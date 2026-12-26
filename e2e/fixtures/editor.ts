import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect } from './base';

export const withEditor = async (
  page: Page,
  editor: 'prompt' | 'composer' | 'snippet' | 'compare',
  run: () => Promise<void>,
) => {
  const kind = editor === 'compare' ? 'prompt' : editor;
  const name = `Test ${editor} ${randomUUID()}`;
  const created = await page.request.post(`/api/${kind}s/create`, {
    form: { name, requestKey: randomUUID() },
    maxRedirects: 0,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.match(new RegExp(`^/${kind}s/([\\w-]+)$`))?.[1];
  if (!id) throw new Error(`Missing created ${kind} ID`);
  try {
    await page.goto(editor === 'compare' ? `${path}/compare` : path);
    await expect(
      page.getByRole('heading', {
        name: editor === 'compare' ? 'Compare versions' : name,
        exact: true,
      }),
    ).toBeVisible();
    await run();
  } finally {
    const form: Record<string, string> = { [`${kind}Id`]: id };
    if (kind !== 'snippet') {
      const current = await page.request.get(
        `/api/authoring/read?kind=${kind}&id=${id}`,
      );
      expect(current.ok()).toBe(true);
      form.expectedRevision = (await current.json()).revision;
      form.requestKey = randomUUID();
    }
    const removed = await page.request.post(`/api/${kind}s/delete`, { form });
    expect(removed.ok()).toBe(true);
  }
};
