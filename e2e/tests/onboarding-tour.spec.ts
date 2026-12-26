import { expect, test } from '../fixtures/base';

test('Help opens the tour again without replacing the dashboard', async ({
  authenticatedPage: page,
}) => {
  const help = page.getByRole('button', { name: 'Help', exact: true });
  const welcome = page.getByRole('heading', { name: 'Welcome to Promptly!' });
  await expect(welcome).toHaveCount(0);
  const original = await help.elementHandle();

  await help.click();
  await expect(welcome).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Create your first prompt' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Skip tour' }).click();
  await expect(
    page.getByRole('button', { name: 'Finish setup' }),
  ).toBeVisible();
  expect(await original.evaluate((button) => button.isConnected)).toBe(true);

  await help.click();
  await expect(welcome).toBeVisible();
});
