import { expect, test } from '../fixtures/base';
import { TEST_USER } from '../helpers/test-data';

test('a stalled dashboard can be opened without resubmitting the password', async ({
  page,
}) => {
  const login = Promise.withResolvers<void>();
  const dashboard = Promise.withResolvers<void>();
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (['/login.data', '/dashboard.data', '/dashboard'].includes(path))
      requests.push(`${request.method()} ${path}`);
  });
  await page.route('**/login.data*', async (route) => {
    await login.promise;
    await route.continue();
  });
  await page.route('**/dashboard.data*', async (route) => {
    await dashboard.promise;
    await route.abort();
  });

  await page.clock.install();
  await page.goto('/login');
  await page.waitForFunction(() => '__reactRouterDataRouter' in window);
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  const link = page.getByRole('link', { name: 'Open dashboard' });
  try {
    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Logging in...' }),
    ).toBeDisabled();
    await page.clock.fastForward(6000);
    await expect(link).toBeHidden();
    login.resolve();
    await expect(
      page.getByRole('button', { name: 'Opening dashboard' }),
    ).toBeDisabled();
    await page.clock.fastForward(4000);
    await expect(link).toBeHidden();
    await page.clock.fastForward(1500);
    await expect(link).toBeVisible();
    expect(requests).toEqual(['POST /login.data', 'GET /dashboard.data']);
    await link.click();
    await expect(page).toHaveURL('/dashboard');
    await expect(
      page.getByRole('button', { name: TEST_USER.email }),
    ).toBeVisible();
    expect(requests).toEqual([
      'POST /login.data',
      'GET /dashboard.data',
      'GET /dashboard',
    ]);
  } finally {
    login.resolve();
    dashboard.resolve();
  }
});
