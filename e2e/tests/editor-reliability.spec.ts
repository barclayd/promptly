import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { BrowserAuthoringDocument } from '../../app/lib/authoring/browser-types';
import { usePromptEditorStore } from '../../app/stores/prompt-editor-store';
import { test as base, expect } from '../fixtures/base';

const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL ?? page.url()).origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await use(page);
  },
});

const withPrompt = async (
  page: Page,
  run: (
    id: string,
    read: () => Promise<BrowserAuthoringDocument>,
  ) => Promise<void>,
) => {
  const created = await page.request.post('/api/prompts/create', {
    form: {
      name: `Editor reliability ${randomUUID()}`,
      requestKey: randomUUID(),
    },
    maxRedirects: 0,
  });
  expect(created.status()).toBe(302);
  const id = created.headers().location.split('/').at(-1);
  if (!id) throw new Error('Missing prompt id');
  const read = async () => {
    const response = await page.request.get(
      `/api/authoring/read?kind=prompt&id=${id}`,
    );
    expect(response.ok()).toBe(true);
    return (await response.json()) as BrowserAuthoringDocument;
  };
  try {
    await run(id, read);
  } finally {
    const deleted = await page.request.post('/api/prompts/delete', {
      form: {
        promptId: id,
        expectedRevision: (await read()).revision ?? '',
        requestKey: randomUUID(),
      },
    });
    expect(deleted.ok()).toBe(true);
  }
};

test('undo and redo never restore a previous prompt into a new document', async () => {
  const store = usePromptEditorStore;
  const init = (promptId: string, systemMessage: string) =>
    store
      .getState()
      .initialize({ ...store.getInitialState(), promptId, systemMessage });
  try {
    init('first', 'Original');
    store.getState().setSystemMessage('First draft');
    init('second', 'Another document');
    // The former trailing undo timer fired after the next prompt had opened.
    await new Promise((resolve) => setTimeout(resolve, 550));
    store.temporal.getState().undo();
    expect(store.getState().systemMessage).toBe('Another document');
    store.getState().setSystemMessage('Second draft');
    store.getState().setUserMessage('New user text');
    store.temporal.getState().undo();
    expect(store.getState()).toMatchObject({
      systemMessage: 'Second draft',
      userMessage: '',
    });
    store.temporal.getState().redo();
    expect(store.getState().userMessage).toBe('New user text');
  } finally {
    store.getState().reset();
  }
});

test('switching between a published prompt and its draft preserves the working copy', async ({
  authenticatedPage: page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /Cannot update a component.*rendering/.test(message.text())
    )
      errors.push(message.text());
  });
  await withPrompt(page, async (id, read) => {
    const save = async (systemMessage: string) => {
      const response = await page.request.post('/api/authoring/save', {
        form: {
          kind: 'prompt',
          id,
          expectedRevision: (await read()).revision ?? '',
          patch: JSON.stringify({ systemMessage }),
          requestKey: randomUUID(),
        },
      });
      expect(response.ok()).toBe(true);
    };
    await save('Published text');
    const published = await page.request.post('/api/prompts/publish', {
      form: {
        promptId: id,
        expectedRevision: (await read()).revision ?? '',
        version: '1.0.0',
        requestKey: randomUUID(),
      },
    });
    expect(published.ok()).toBe(true);
    await save('Unpublished working draft');
    await page.goto(`/prompts/${id}`);
    const system = page.locator('#textarea-system-prompt');
    await expect(system).toHaveValue('Unpublished working draft');
    await page
      .getByRole('row', { name: /1\.0\.0/ })
      .getByRole('button', { name: 'Open menu' })
      .click();
    await page.getByRole('menuitem', { name: 'View version' }).click();
    await expect(system).toBeDisabled();
    await expect(system).toHaveValue('Published text');
    await page.getByRole('button', { name: 'Back to latest' }).click();
    await expect(system).toBeEditable();
    await expect(system).toHaveValue('Unpublished working draft');
    expect(errors).toEqual([]);
    await system.fill('A corrected draft');
    await system.press('Control+z');
    await expect(system).toHaveValue('Unpublished working draft');
    await system.press('Control+Shift+Z');
    await expect(system).toHaveValue('A corrected draft');
    await expect(
      page.getByText('All changes saved', { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(system).toHaveValue('A corrected draft');
    expect((await read()).version.status).toBe('draft');
  });
});

test('a page exit flushes the pending draft once and an interrupted request stays retryable', async ({
  authenticatedPage: page,
}) => {
  await withPrompt(page, async (id, read) => {
    await page.goto(`/prompts/${id}`);
    const system = page.locator('#textarea-system-prompt');
    await expect(system).toBeEditable();
    await page.route('**/api/authoring/save', (route) => route.abort(), {
      times: 1,
    });
    await system.fill('Preserve my edit before the next autosave');
    const sent = await page.evaluate(() => {
      // Observe the fetch synchronously to distinguish the page-exit flush
      // from a delayed autosave, even on a slow CI worker.
      const send = window.fetch;
      const requests: boolean[] = [];
      window.fetch = (input, init) => {
        if (input === '/api/authoring/save')
          requests.push(Boolean(init?.keepalive));
        return send(input, init);
      };
      try {
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pagehide'));
        return requests;
      } finally {
        window.fetch = send;
      }
    });
    expect(sent).toEqual([true]);
    const retry = page.getByRole('button', { name: 'Retry save', exact: true });
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(
      page.getByText('All changes saved', { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(system).toHaveValue(
      'Preserve my edit before the next autosave',
    );
    expect((await read()).definition).toMatchObject({
      systemMessage: 'Preserve my edit before the next autosave',
    });
  });
});

test('denied clipboard access offers manual copying and a retry can succeed', async ({
  authenticatedPage: page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await withPrompt(page, async (id) => {
    await page.goto(`/prompts/${id}`);
    const system = page.locator('#textarea-system-prompt');
    const example = 'Fictional delivery instructions';
    await system.fill(example);
    await page.evaluate((expected) => {
      let denied = true;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            if (denied) {
              denied = false;
              throw new DOMException(
                'Clipboard access denied',
                'NotAllowedError',
              );
            }
            if (text !== expected) throw new Error('Wrong text copied');
          },
        },
      });
    }, example);
    const copy = page.getByRole('button', {
      name: 'Copy System Prompt',
      exact: true,
    });
    await copy.click();
    await expect(
      page.getByText(
        'Could not copy automatically. Select the text and copy it manually.',
      ),
    ).toBeVisible();
    await expect(system).toHaveValue(example);
    await copy.click();
    await expect(
      page.getByRole('button', { name: 'System Prompt copied' }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    await expect(
      page.getByText('All changes saved', { exact: true }),
    ).toBeVisible();
  });
});

const localTimeTest = test.extend({ timezoneId: 'America/Los_Angeles' });

localTimeTest(
  'document lists hydrate and show local update times',
  async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) =>
      errors.push(`${new URL(page.url()).pathname}: ${error.message}`),
    );
    for (const path of ['/prompts', '/snippets', '/composers']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const date = page.locator(`a[href^="${path}/"] time[datetime]`).first();
      await expect(date).toBeVisible();
      const local = await date.evaluate((element) =>
        new Date((element as HTMLTimeElement).dateTime).toLocaleString(
          undefined,
          {
            dateStyle: 'medium',
            timeStyle: 'short',
          },
        ),
      );
      await expect(date).toHaveText(local);
    }
    expect(errors).toEqual([]);
  },
);
