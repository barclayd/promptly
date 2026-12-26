import { randomUUID } from 'node:crypto';
import { expect, test } from '../fixtures/phone';

test('phone composer keeps formatting, picker search and draft focus through rotation', async ({
  authenticatedPage: page,
}) => {
  const post = (path: string, form: Record<string, string>) =>
    page.request.post(path, {
      form: { ...form, requestKey: randomUUID() },
      maxRedirects: 0,
    });
  const created = await post('/api/composers/create', {
    name: `Phone composer ${randomUUID().slice(0, 8)}`,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.split('/').at(-1);
  if (!id) throw new Error('Missing composer ID');
  const revision = async () => {
    const response = await page.request.get(
      `/api/authoring/read?kind=composer&id=${id}`,
    );
    expect(response.ok()).toBe(true);
    return (await response.json()).revision ?? '';
  };

  try {
    // Give the picker enough rows to require scrolling, even in a new workspace.
    const schema = Array.from({ length: 12 }, (_, index) => ({
      name: `phone_field_${index}`,
      type: 'string',
    }));
    const saved = await post('/api/authoring/save', {
      kind: 'composer',
      id,
      expectedRevision: await revision(),
      patch: JSON.stringify({ config: { schema } }),
    });
    expect(saved.ok()).toBe(true);
    await page.goto(path);
    const toolbar = page.getByRole('toolbar', { name: 'Composer formatting' });
    const tool = (name: string) =>
      toolbar.getByRole('button', { name, exact: true });
    const insert = tool('Insert prompt or variable');
    for (const [width, height] of [
      [375, 667],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(insert).toBeInViewport({ ratio: 0.98 });
      await expect(tool('More options')).toBeInViewport({ ratio: 0.98 });
      await tool('Text Color').tap();
      await expect(
        page.getByRole('button', { name: 'Blue Text Color' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await page
      .locator('button[aria-expanded]')
      .filter({ hasText: /^Test$/ })
      .scrollIntoViewIfNeeded();
    await expect(
      page.locator('header').getByRole('button', { name: 'Toggle sidebar' }),
    ).toBeInViewport();
    const editor = page.locator('.composer-editor .tiptap');
    if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
      await expect(editor).toHaveCSS('font-size', '16px');
    }
    await editor.fill('Draft before rotation');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-separator]')).toBeVisible();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveText('Draft before rotation');
    await page.setViewportSize({ width: 667, height: 375 });
    await insert.tap();
    const picker = page.getByRole('dialog');
    const search = picker.getByRole('combobox');
    await expect(search).toBeInViewport({ ratio: 0.98 });
    await search.fill('phone_field_11');
    await picker.getByRole('option', { name: 'phone_field_11' }).tap();
    await expect(editor).toContainText('phone_field_11');
    await expect(
      page.getByText('All changes saved', { exact: true }),
    ).toBeVisible();
  } finally {
    await post('/api/composers/delete', {
      composerId: id,
      expectedRevision: await revision(),
    });
  }
});
