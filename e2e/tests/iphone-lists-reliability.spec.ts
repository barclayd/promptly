import { expect, test } from '../fixtures/phone';

test.use({ viewport: { width: 320, height: 568 } });

test('phone settings keep key details and actions reachable without sideways scrolling', async ({
  authenticatedPage: page,
}) => {
  await page.goto('/settings', { waitUntil: 'networkidle' });
  for (const type of ['Promptly', 'LLM']) {
    await page.setViewportSize({ width: 320, height: 568 });
    const tab = page.getByRole('tab', { name: `${type} API Keys` });
    await tab.tap();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const panel = page.getByRole('tabpanel');
    const addKey = panel.getByRole('button', { name: /^Add (LLM )?API Key$/ });
    await expect(addKey).toBeVisible();
    const table = panel.locator('[data-slot="table-container"]');
    // Use existing masked previews only. Never create or delete credentials.
    if (await table.count()) {
      for (const viewport of [
        { width: 320, height: 568 },
        { width: 844, height: 390 },
      ]) {
        await page.setViewportSize(viewport);
        await expect
          .poll(() =>
            table.evaluate((node) => node.scrollWidth <= node.clientWidth),
          )
          .toBe(true);
        const remove = table.getByRole('button', { name: /Delete/ }).first();
        await expect(remove).toBeInViewport({ ratio: 0.95 });
        await remove.tap({ trial: true });
      }
    } else {
      await expect(panel.getByText(/^No (LLM )?API keys yet$/)).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await addKey.tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Name')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).tap();
    await expect(dialog).toBeHidden();
  }
});

test('phone MCP settings hydrate cleanly and wrap the Cursor callback URLs', async ({
  authenticatedPage: page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/settings?tab=mcp', { waitUntil: 'networkidle' });
  const guide = page.locator('details').filter({
    has: page.locator('summary').filter({ hasText: /^Cursor$/ }),
  });
  await guide.locator('summary').tap();
  const steps = guide.getByText(/cursor:\/\/anysphere/);
  await expect(steps).toBeVisible();
  expect(
    await steps.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  expect(errors).toEqual([]);
});
