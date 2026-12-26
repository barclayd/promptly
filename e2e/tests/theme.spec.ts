import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/base';
import { TEST_USER } from '../helpers/test-data';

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

const chooseTheme = async (page: Page, theme: 'Dark' | 'Light' | 'System') => {
  await page.getByRole('button', { name: TEST_USER.email }).click();
  await page.getByRole('menuitem', { name: 'Toggle Theme' }).hover();
  const option = page.getByRole('menuitemradio', { name: theme });
  await expect(option).toBeVisible();

  // remix-themes changes the class immediately, then persists the choice
  // with a separate POST. Wait for the cookie before reloading the page.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/set-theme',
  );
  await option.click();
  const response = await saved;
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ success: true });
};

test('can toggle to dark mode via user menu', async ({
  authenticatedPage: page,
}) => {
  await chooseTheme(page, 'Dark');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
});

test('theme persists after page reload', async ({
  authenticatedPage: page,
}) => {
  await chooseTheme(page, 'Dark');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await chooseTheme(page, 'Light');
  await expect(page.locator('html')).toHaveClass(/\blight\b/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\blight\b/);
});

test('system theme option respects OS preference', async ({
  authenticatedPage: page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await chooseTheme(page, 'System');
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\blight\b/);
});
