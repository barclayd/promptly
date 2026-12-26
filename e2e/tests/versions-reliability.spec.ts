import { randomUUID } from 'node:crypto';
import { expect, test } from '../fixtures/base';

test.use({ viewport: { width: 863, height: 994 } });

test('version history fits narrow panels and preserves selection across navigation', async ({
  authenticatedPage: page,
}) => {
  const origin = new URL(page.url()).origin;
  const post = (path: string, form: Record<string, string>) =>
    page.request.post(path, {
      form,
      headers: { Origin: origin },
      maxRedirects: 0,
    });
  const created = await post('/api/snippets/create', {
    name: `Version history ${randomUUID()}`,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const snippetId = path.split('/').at(-1);
  if (!snippetId) throw new Error('Missing snippet ID');
  try {
    for (let index = 0; index < 6; index++) {
      expect((await post(path, { content: `Revision ${index}` })).ok()).toBe(
        true,
      );
      const published = await post('/api/snippets/publish', {
        snippetId,
        version: `1.${index}.0`,
      });
      expect(published.ok()).toBe(true);
    }
    expect((await post(path, { content: 'Working draft' })).ok()).toBe(true);

    const draft = `${path}?source=history`;
    const oldest = `${draft}&version=1.0.0`;
    await page.goto(oldest);
    const history = page.getByRole('table', { name: 'Version history' });
    const version = (name: string) =>
      history.getByRole('link', { name, exact: true });
    const previous = page.getByRole('button', { name: 'Go to previous page' });
    const next = page.getByRole('button', { name: 'Go to next page' });
    await expect(version('1.0.0')).toHaveAttribute('aria-current', 'page');
    await expect(next).toBeDisabled();

    const row = history.getByRole('row', { name: /1\.0\.0/ });
    const summary = row.locator('summary');
    await expect(summary.locator('time')).toBeVisible();
    await summary.press('Enter');
    await expect(row.getByText('Created by', { exact: true })).toBeVisible();
    await expect(row.locator('details dd time')).toBeVisible();
    await expect(page).toHaveURL(oldest);
    await summary.press('Enter');

    for (const width of [863, 1000, 390]) {
      await page.setViewportSize({ width, height: 994 });
      await expect(version('1.0.0')).toBeVisible();
      await expect
        .poll(() =>
          history.evaluate((table) => {
            const wrapper = table.parentElement;
            const nav = table
              .closest('[data-slot=sidebar-group-content]')
              ?.querySelector('nav');
            return (
              !!wrapper &&
              wrapper.scrollWidth <= wrapper.clientWidth &&
              !!nav &&
              nav.scrollWidth <= nav.clientWidth
            );
          }),
        )
        .toBe(true);
    }
    await previous.click();
    await expect(previous).toBeDisabled();
    await version('Latest').press('Enter');
    await expect(page).toHaveURL(draft);
    await expect(page.locator('#textarea-system-prompt-snippet')).toHaveValue(
      'Working draft',
    );
    await next.click();
    await row.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('menuitem', { name: 'View version' }).click();
    await expect(page).toHaveURL(oldest);
    await expect(version('1.0.0')).toHaveAttribute('aria-current', 'page');
    await page.goBack();
    await expect(page).toHaveURL(draft);
    await page.goForward();
    await expect(version('1.0.0')).toHaveAttribute('aria-current', 'page');

    await page.setViewportSize({ width: 3200, height: 994 });
    await expect(
      history.getByRole('columnheader', { name: 'Last Updated' }),
    ).toBeVisible();
    await expect(row.locator('summary')).toBeHidden();
  } finally {
    await post('/api/snippets/delete', { snippetId });
  }
});
