import { randomUUID } from 'node:crypto';
import type { Page, WebSocketRoute } from '@playwright/test';
import { expect, test } from '../fixtures/base';
import { ROUTES } from '../helpers/test-data';

test.use({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL ?? '').origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await use(page);
  },
});

test('search recovers after interrupted requests and refreshes when reopened', async ({
  authenticatedPage: page,
}) => {
  let status = 'offline';
  await page.route('**/api/search-prompts', async (route) => {
    if (status === 'offline') return route.abort();
    if (status === 'unavailable')
      return route.fulfill({ status: 503, json: { error: 'Unavailable' } });
    return route.fulfill({
      json: {
        prompts: [
          {
            id: 'first',
            name: 'Reply',
            description: 'Welcome email',
            folderName: 'Inbox',
            url: '/dashboard',
          },
          {
            id: 'second',
            name: 'Reply',
            description: status === 'ready' ? 'Order status' : 'Delivery delay',
            folderName: 'constructor',
            url: '/snippets',
          },
        ],
      },
    });
  });
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  const retry = dialog.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await dialog.getByPlaceholder('Search').fill('Order');
  status = 'unavailable';
  await retry.click();
  await expect(retry).toBeVisible();
  status = 'ready';
  await retry.click();
  await expect(dialog.getByRole('option')).toHaveCount(1);
  await expect(dialog.getByRole('option')).toContainText('Order status');
  await page.keyboard.press('Control+k');
  await expect(dialog).toBeHidden();
  status = 'updated';
  await page.keyboard.press('Control+k');
  await expect(dialog.getByPlaceholder('Search')).toHaveValue('');
  await expect(dialog.getByText('Delivery delay')).toBeVisible();
  await dialog.getByText('Delivery delay').click();
  await expect(page).toHaveURL(ROUTES.snippets);
  await expect(dialog).toBeHidden();
});

test('dashboard navigation survives blocked local storage and session storage, and Back closes search', async ({
  authenticatedPage: page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, key, {
        get: () => {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    }
  });
  await page.goto(ROUTES.dashboard, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'All snippets' }).click();
  await expect(page).toHaveURL(ROUTES.snippets);
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(ROUTES.dashboard);
  await expect(dialog).toBeHidden();
  await page.goForward();
  await expect(page).toHaveURL(ROUTES.snippets);
  expect(errors).toEqual([]);
});

test('invalid recents and setup progress do not break dashboard navigation', async ({
  authenticatedPage: page,
}) => {
  await page.evaluate(() => {
    const skipped = Object.keys(localStorage).find((key) =>
      key.startsWith('promptly:onboarding-skipped:'),
    );
    if (!skipped) throw new Error('Missing fixture user');
    localStorage.setItem(skipped.replace('skipped', 'step'), '3broken');
    localStorage.setItem('promptly-recents', '[null, {"url": []}]');
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'promptly-recents' }),
    );
  });
  await page.getByRole('link', { name: 'All snippets' }).click();
  await expect(page).toHaveURL(ROUTES.snippets);
  await expect(page.getByText('Finish setup')).toHaveCount(0);
});

test('snippet validation keeps the form open and slow creation cannot be submitted twice', async ({
  authenticatedPage: page,
}) => {
  await page.getByRole('link', { name: 'All snippets' }).click();
  await page
    .getByRole('button', { name: /^(New Snippet|Create Snippet)$/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Create a new snippet' });
  const name = dialog.getByLabel('Name');
  await name.fill('  ');
  await dialog.getByLabel('Description').fill('Preserve this input');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(
    dialog.getByText('Name must be at least 2 characters'),
  ).toBeVisible();
  await expect(page).toHaveURL(ROUTES.snippets);
  await expect(dialog.getByLabel('Description')).toHaveValue(
    'Preserve this input',
  );

  const release = Promise.withResolvers<void>();
  let submissions = 0;
  await page.route('**/api/snippets/create*', async (route) => {
    submissions++;
    await release.promise;
    await route.continue();
  });
  const title = `E2E snippet ${randomUUID()}`;
  await name.fill(title);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  try {
    await expect(
      dialog.getByRole('button', { name: 'Creating...' }),
    ).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
  } finally {
    release.resolve();
  }
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').at(-1);
  if (!id) throw new Error('Missing snippet ID');
  try {
    expect(submissions).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(ROUTES.snippets);
    await page.goForward();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByRole('menubar').getByText('File').click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(page).toHaveURL(ROUTES.snippets);
    await expect(page.locator(`a[href="/snippets/${id}"]`)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(ROUTES.snippets);
    await expect(page.getByText('Snippet not found')).toHaveCount(0);
  } finally {
    await page.request.post('/api/snippets/delete', {
      form: { snippetId: id },
    });
  }
});

test('mobile dashboard controls expose the sidebar and search by name', async ({
  authenticatedPage: page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const header = page.locator('header');
  const toggle = header.getByRole('button', { name: 'Toggle sidebar' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  const sidebar = page.getByRole('dialog', { name: 'Sidebar' });
  await expect(sidebar).toBeVisible();
  await sidebar.getByRole('link', { name: 'Snippets', exact: true }).click();
  await expect(page).toHaveURL(ROUTES.snippets);
  await expect(sidebar).toBeHidden();
  await header.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
});

for (const timing of ['before', 'after']) {
  test(`a delayed snippet snapshot ${timing} autosave preserves the first edit`, async ({
    authenticatedPage: page,
  }) => {
    const created = await page.request.post('/api/snippets/create', {
      form: { name: `E2E snapshot ${randomUUID()}` },
      maxRedirects: 0,
    });
    const path = created.headers().location;
    const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
    if (!id) throw new Error('Snippet was not created');
    try {
      const ready = Promise.withResolvers<WebSocketRoute>();
      await page.routeWebSocket(`**/api/presence/${id}`, (socket) => {
        socket.onMessage((frame) => {
          if (JSON.parse(frame.toString()).type === 'init')
            ready.resolve(socket);
        });
      });
      // Playwright installs the socket route on the next document load.
      await page.goto(ROUTES.snippets);
      await page.locator(`a[href="${path}"]`).first().click();
      const input = page.locator('#textarea-system-prompt-snippet');
      const saved = page.waitForRequest(
        (request) =>
          request.method() === 'POST' && request.url().includes(path),
      );
      await input.fill('Fresh local edit');
      const socket = await ready.promise;
      const confirmed = page.getByText(/^Saved/).first();
      if (timing === 'after') await expect(confirmed).toBeVisible();
      socket.send(
        JSON.stringify({
          type: 'content_state',
          systemMessage: 'Stale initial text',
          userMessage: '',
          version: 3,
        }),
      );
      // The cursor is delivered in order, so its label proves that the
      // snapshot was processed before checking the editor.
      socket.send(
        JSON.stringify({
          type: 'cursor_sync',
          userId: 'other',
          userName: 'Morgan Lee',
          field: 'systemMessage',
          position: 0,
          textareaWidth: 400,
          isActive: true,
        }),
      );
      await expect(page.getByText('Morgan Lee')).toBeAttached();
      expect((await saved).postDataJSON().content).toBe('Fresh local edit');
      await expect(confirmed).toBeVisible();
      await expect(input).toHaveValue('Fresh local edit');
      socket.send(
        JSON.stringify({
          type: 'content_sync',
          userId: 'other',
          field: 'systemMessage',
          value: 'Live collaborator edit',
          version: 4,
        }),
      );
      await expect(input).toHaveValue('Live collaborator edit');
    } finally {
      await page.request.post('/api/snippets/delete', {
        form: { snippetId: id },
      });
    }
  });
}

test('snippet publishing waits for a confirmed save, including edits during a slow save', async ({
  authenticatedPage: page,
}) => {
  const renderErrors: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /Cannot update a component.*rendering/.test(message.text())
    )
      renderErrors.push(message.text());
  });
  const created = await page.request.post('/api/snippets/create', {
    form: { name: `E2E save ${randomUUID()}` },
    maxRedirects: 0,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
  if (!id) throw new Error('Snippet was not created');
  const release = Promise.withResolvers<void>();
  try {
    // Saving the first change to a published version creates a new draft.
    // Its revalidation must not reset an edit made during that request.
    const initial = await page.request.post('/api/snippets/publish', {
      form: { snippetId: id, version: '1.0.0' },
    });
    expect(initial.ok()).toBe(true);
    await page.clock.install();
    await page.goto(path, { waitUntil: 'networkidle' });
    const input = page.locator('#textarea-system-prompt-snippet');
    const publish = page.getByRole('button', { name: 'Publish', exact: true });
    let saves = 0;
    await page.route(`**${path}*`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      saves++;
      if (saves === 1) {
        await release.promise;
      }
      return route.continue();
    });
    await input.fill('First edit');
    await expect.poll(() => saves).toBe(1);
    await expect(publish).toBeDisabled({ timeout: 2000 });
    await expect(page.getByText('Saving...', { exact: true })).toBeVisible();
    await input.fill('Final edit');
    await page.clock.fastForward(1100);
    expect(saves).toBe(1);
    release.resolve();
    await expect(publish).toBeEnabled();
    await expect(page.getByText(/^Saved/).first()).toBeVisible();
    expect(saves).toBe(2);
    await expect(input).toHaveValue('Final edit');
    await publish.click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.goto(`${path}?version=1.1.0`);
    await expect(input).toBeDisabled();
    await expect(input).toHaveValue('Final edit');
    expect(renderErrors).toEqual([]);
  } finally {
    release.resolve();
    await page.request.post('/api/snippets/delete', {
      form: { snippetId: id },
    });
  }
});

const wouldWarnOnUnload = (page: Page) =>
  page.evaluate(
    () =>
      !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
  );

test('unsaved snippet changes flush when hidden and require confirmation to leave after failure', async ({
  authenticatedPage: page,
}) => {
  const created = await page.request.post('/api/snippets/create', {
    form: { name: `E2E leave ${randomUUID()}` },
    maxRedirects: 0,
  });
  const path = created.headers().location;
  const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
  if (!id) throw new Error('Snippet was not created');
  try {
    await page.clock.install();
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(await wouldWarnOnUnload(page)).toBe(false);
    await page.route(`**${path}*`, (route) => route.abort(), { times: 1 });
    const input = page.locator('#textarea-system-prompt-snippet');
    // Freeze the debounce timer. Only the visibility change can flush it.
    await page.clock.pauseAt(new Date(Date.now() + 5000));
    await input.fill('Keep this unsaved edit.');
    expect(await wouldWarnOnUnload(page)).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
      Reflect.deleteProperty(document, 'hidden');
    });
    await expect(
      page.getByRole('button', { name: 'Retry save' }),
    ).toBeVisible();
    await page.clock.resume();
    expect(await wouldWarnOnUnload(page)).toBe(true);
    const snippets = page.getByRole('link', { name: 'Snippets', exact: true });
    const prompts: string[] = [];
    page.on('dialog', async (dialog) => {
      prompts.push(dialog.message());
      if (prompts.length === 1) await dialog.dismiss();
      else await dialog.accept();
    });
    await snippets.click();
    await expect
      .poll(() => prompts)
      .toEqual([expect.stringContaining('Discard')]);
    await expect(page).toHaveURL(path);
    await expect(input).toHaveValue('Keep this unsaved edit.');
    await snippets.click();
    await expect(page).toHaveURL(ROUTES.snippets);
    expect(prompts).toHaveLength(2);
    expect(await wouldWarnOnUnload(page)).toBe(false);
  } finally {
    await page.request.post('/api/snippets/delete', {
      form: { snippetId: id },
    });
  }
});

test('a failed snippet save or publish keeps the editor available for retry', async ({
  authenticatedPage: page,
}) => {
  const created = await page.request.post('/api/snippets/create', {
    form: { name: `E2E retry ${randomUUID()}` },
    maxRedirects: 0,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
  if (!id) throw new Error('Snippet was not created');
  try {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.route(`**${path}*`, (route) => route.abort(), { times: 1 });
    const input = page.locator('#textarea-system-prompt-snippet');
    const publish = page.getByRole('button', { name: 'Publish', exact: true });
    await input.fill('Keep these instructions.');
    const retry = page.getByRole('button', { name: 'Retry save' });
    await expect(retry).toBeVisible();
    await expect(
      page.getByText('Unsaved changes', { exact: true }),
    ).toBeVisible();
    await expect(input).toHaveValue('Keep these instructions.');
    await expect(publish).toBeDisabled();
    await retry.click();
    await expect(publish).toBeEnabled();
    await expect(retry).toBeHidden();
    expect(await wouldWarnOnUnload(page)).toBe(false);
    await publish.click();
    const dialog = page.getByRole('dialog', { name: 'Publish version' });
    const confirm = dialog.getByRole('button', { name: 'Publish' });
    await page.route('**/api/snippets/publish*', (route) => route.abort(), {
      times: 1,
    });
    await confirm.click();
    await expect(dialog.getByRole('alert')).toContainText(
      'Could not confirm publication',
    );
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(dialog).toBeHidden();
    await page.goto(`${path}?version=1.0.0`);
    await expect(input).toBeDisabled();
    await expect(input).toHaveValue('Keep these instructions.');
  } finally {
    await page.request.post('/api/snippets/delete', {
      form: { snippetId: id },
    });
  }
});

test('creating another snippet from the sidebar closes the dialog on the new editor', async ({
  authenticatedPage: page,
}) => {
  const first = await page.request.post('/api/snippets/create', {
    form: { name: `E2E first ${randomUUID()}` },
    maxRedirects: 0,
  });
  const path = first.headers().location;
  const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
  if (!id) throw new Error('Snippet was not created');
  const ids = [id];
  try {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'More creation options' }).click();
    await page.getByRole('menuitem', { name: 'Create Snippet' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create a new snippet' });
    const name = `E2E second ${randomUUID()}`;
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByRole('button', { name: 'Create', exact: true }).click();
    await page.waitForURL(
      (url) =>
        url.pathname !== path && /^\/snippets\/[\w-]+$/.test(url.pathname),
    );
    const next = new URL(page.url()).pathname;
    ids.push(next.slice('/snippets/'.length));
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page
      .locator('#textarea-system-prompt-snippet')
      .fill('Keep this last edit');
    await page.getByRole('link', { name: 'Snippets', exact: true }).click();
    await expect(page).toHaveURL(ROUTES.snippets);
    await page.goto(next);
    await expect(page.locator('#textarea-system-prompt-snippet')).toHaveValue(
      'Keep this last edit',
    );
  } finally {
    for (const snippetId of ids)
      await page.request.post('/api/snippets/delete', { form: { snippetId } });
  }
});
