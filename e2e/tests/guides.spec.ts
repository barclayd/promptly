import { expect, test } from '@playwright/test';
import { guidePaths, sdkExampleUrl } from '../../app/lib/marketing';

test.use({ javaScriptEnabled: false });

test('readers can reach the drafting and composer examples without JavaScript', async ({
  page,
}) => {
  const tutorial = 'https://docs.promptlycms.com/guides/embedded-cms-drafting/';
  const editor = `${tutorial}#try-the-editor`;
  const composer =
    'https://docs.promptlycms.com/guides/fetching-composers/#run-the-email-example';
  const links = {
    '/#example': [editor, composer],
    '/guides': [editor, composer],
    '/guides/non-developers-edit-prompts': [editor],
    '/guides/move-prompts-out-of-code': [composer],
    '/guides/prompt-cms-vs-git': [tutorial],
  };

  for (const [path, targets] of Object.entries(links)) {
    await page.goto(path);
    for (const href of targets) {
      await expect(page.locator(`main a[href="${href}"]`)).toBeVisible();
    }
  }
});

test('readers can find a guide and compare replies without signing in', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('contentinfo').locator('a[href="/guides"]').click();
  await expect(page).toHaveURL(/\/guides$/);
  const main = page.getByRole('main');
  for (const href of guidePaths) {
    await expect(main.locator(`a[href="${href}"]`)).toBeVisible();
  }
  await main
    .getByRole('link', { name: /update AI prompts without redeploying/i })
    .click();
  await expect(
    main.locator('header').getByRole('link', { name: 'Run the SDK example' }),
  ).toHaveAttribute('href', sdkExampleUrl);
  await main.getByRole('link', { name: 'Try the example' }).click();
  await expect(page).toHaveURL(/\/#example$/);
  await expect(page.locator('#example')).toBeInViewport();
  await expect(page.getByText('Sample reply · v1.0.0')).toBeVisible();
  await page
    .locator('#example label')
    .filter({ hasText: 'After publishing' })
    .click();
  await expect(page.getByText('Sample reply · v1.1.0')).toBeVisible();
});

test('mobile readers can jump to a step and follow the next guide', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/guides/app-using-old-prompt');
  await page.locator('article summary').click();
  await page
    .getByRole('link', { name: 'The fresh read still returns the old version' })
    .click();
  await expect(page.locator('#check-the-publication')).toBeInViewport();
  await page.getByRole('link', { name: 'test and publish the change' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'How to update AI prompts without redeploying your app',
  );
});
