import { withEditor } from '../fixtures/editor';
import { expect, test } from '../fixtures/phone';

for (const editor of ['prompt', 'snippet', 'composer'] as const) {
  test(`phone ${editor} exposes sharing and edit controls in portrait and landscape`, async ({
    authenticatedPage: page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await withEditor(page, editor, async () => {
      const item = (name: string) =>
        page.getByRole('menuitem', { name, exact: true });
      await item('File').tap();
      await item('Share').tap();
      await expect(
        page.getByRole('menuitem', { name: /Copy .* ID/ }),
      ).toBeInViewport({ ratio: 0.99 });
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await item('Edit').tap();
      await item('Edit Details...').tap();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel('Name')).toBeVisible();
      await page.setViewportSize({ width: 667, height: 310 });
      await expect(dialog).toBeInViewport({ ratio: 0.99 });
      const cancel = dialog.getByRole('button', { name: 'Cancel' });
      await cancel.scrollIntoViewIfNeeded();
      await expect(cancel).toBeInViewport();
      await cancel.tap();
      await expect(dialog).toBeHidden();
      await expect(
        page.getByRole('button', { name: 'Publish', exact: true }),
      ).toHaveCount(1);
    });
  });
}

test('touch help and a scrollable calculator stay usable on a phone', async ({
  authenticatedPage: page,
}) => {
  await withEditor(page, 'prompt', async () => {
    // The server renders the desktop sidebar until the phone layout hydrates.
    await expect(page.locator('[data-slot="sidebar-container"]')).toHaveCount(
      0,
    );
    const about = page.getByRole('button', { name: 'About System Prompt' });
    await about.tap();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await about.tap();
    await expect(page.getByRole('tooltip')).toBeHidden();
    await page
      .getByRole('button', { name: 'Cost calculator for System Prompt' })
      .tap();
    const calculator = page.getByRole('dialog');
    await expect(calculator).toBeInViewport({ ratio: 0.99 });
    const currency = calculator.getByLabel('Currency');
    await currency.tap();
    await expect(page.getByRole('listbox')).toBeVisible();
  });
});

test('landscape search keeps its input and close button in reach', async ({
  authenticatedPage: page,
}) => {
  await page.setViewportSize({ width: 667, height: 310 });
  await page.locator('header').getByRole('button', { name: 'Search' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await expect(
    dialog
      .getByRole('option')
      .first()
      .or(dialog.getByText('No prompts found.')),
  ).toBeVisible();
  await expect(dialog).toBeInViewport({ ratio: 0.99 });
  await expect(dialog.getByRole('combobox')).toBeInViewport({ ratio: 0.99 });
  await dialog.getByRole('button', { name: 'Close' }).tap();
  await expect(dialog).toBeHidden();
});
