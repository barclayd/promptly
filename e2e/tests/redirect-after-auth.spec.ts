import type { EntryContext } from 'react-router';
import { expect, test } from '../fixtures/base';
import { ROUTES, TEST_USER } from '../helpers/test-data';

// Each test is self-contained and independent.
// We avoid describe blocks to reduce cognitive load and nesting.
// See: https://kentcdodds.com/blog/avoid-nesting-when-youre-testing

test('unauthenticated user visiting protected route is redirected to login with redirectTo param', async ({
  page,
}) => {
  await page.goto(ROUTES.prompts);

  // Should be redirected to login with the original URL preserved
  await expect(page).toHaveURL(/\/login\?redirectTo=%2Fprompts/);
  await expect(
    page.getByRole('button', { name: 'Login', exact: true }),
  ).toBeVisible();
});

test('login redirects to original URL instead of dashboard', async ({
  page,
}) => {
  // Go to a protected route while unauthenticated
  await page.goto(ROUTES.settings);
  await page.waitForURL(/\/login\?redirectTo/, { timeout: 10000 });

  // Fill in credentials and submit
  const emailField = page.locator('#email');
  const passwordField = page.locator('#password');

  await emailField.waitFor({ state: 'visible', timeout: 10000 });
  await emailField.fill(TEST_USER.email);

  await passwordField.waitFor({ state: 'visible', timeout: 10000 });
  await passwordField.fill(TEST_USER.password);

  const loginButton = page.getByRole('button', { name: 'Login', exact: true });
  await loginButton.click();

  // Should redirect to settings, not dashboard
  await page.waitForURL(/\/settings/, { timeout: 30000 });
  await expect(page).toHaveURL(ROUTES.settings);
});

test('default login opens the dashboard without reloading across a deploy', async ({
  page,
}) => {
  await page.route('**/__manifest*', (route) =>
    route.fulfill({
      status: 204,
      headers: { 'X-Remix-Reload-Document': 'true' },
    }),
  );
  const requested: string[] = [];
  const posts: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    requested.push(path);
    if (request.method() === 'POST') posts.push(path);
  });
  const [discovery] = await Promise.all([
    page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/__manifest',
    ),
    page.goto(ROUTES.login),
  ]);
  expect(discovery.status()).toBe(204);
  const paths = new URL(discovery.url()).searchParams.get('paths')?.split(',');
  expect(paths).toContain(ROUTES.dashboard);
  expect(requested).not.toContain('/dashboard.data');
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);

  const emailField = page.locator('#email');
  const passwordField = page.locator('#password');

  await emailField.waitFor({ state: 'visible', timeout: 10000 });
  await emailField.fill(TEST_USER.email);

  await passwordField.waitFor({ state: 'visible', timeout: 10000 });
  await passwordField.fill(TEST_USER.password);

  const loginButton = page.getByRole('button', { name: 'Login', exact: true });
  await loginButton.click();

  // Should redirect to dashboard (default)
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await expect(page).toHaveURL(ROUTES.dashboard);
  await expect(
    page.getByRole('button', { name: 'Toggle sidebar' }),
  ).toBeVisible();
  expect(posts.filter((path) => path !== '/api/diagnostics/login')).toEqual([
    '/login.data',
  ]);
  expect(requested).not.toContain(ROUTES.dashboard);
  expect(requested.filter((url) => url === '/dashboard.data')).toHaveLength(1);
});

for (const scenario of [
  'typing',
  'autofill',
  'cleared autofill',
  'invalid password',
  'offline',
  'offline submit',
  'save data',
  'unknown connection',
  'settings',
]) {
  test(`login waits for authentication to run dashboard scripts and load data (${scenario})`, async ({
    page,
  }) => {
    // The dev server has no production chunks. Supply their names in the manifest.
    const sidebar = '/assets/sidebar-abcdefgh.js';
    const tabs = '/assets/tabs-abcdefgh.js';
    const dashboard = '/assets/dashboard-abcdefgh.js';
    for (const asset of [sidebar, tabs, dashboard]) {
      await page.route(`**${asset}`, (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: 'window.dashboardRan = true',
        }),
      );
    }
    const gate = Promise.withResolvers<void>();
    await page.route('**/login.data*', async (route) => {
      await gate.promise;
      if (scenario === 'invalid password') return route.continue();
      await route.abort('failed');
    });
    const requested: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if ([sidebar, tabs, dashboard, '/dashboard.data'].includes(path))
        requested.push(path);
    });
    await page.addInitScript((scenario) => {
      if (scenario === 'offline submit') {
        Object.defineProperty(navigator, 'onLine', { value: false });
      }
      Object.defineProperty(navigator, 'connection', {
        value:
          scenario === 'unknown connection'
            ? undefined
            : { saveData: scenario === 'save data' },
      });
    }, scenario);
    await page.goto(
      scenario === 'settings' ? '/login?redirectTo=%2Fsettings' : ROUTES.login,
    );
    // Save Data can prevent automatic route discovery.
    await page.waitForFunction(() => '__reactRouterDataRouter' in window);
    await page.evaluate(
      ({ sidebar, tabs, dashboard }) => {
        const manifest = (
          window as Window & {
            __reactRouterManifest?: EntryContext['manifest'];
          }
        ).__reactRouterManifest;
        if (!manifest) throw new Error('Missing manifest');
        const { routes } = manifest;
        const login = routes['routes/auth/login'];
        if (!login) throw new Error('Missing login route');
        routes['routes/dashboard'] = {
          ...(routes['routes/dashboard'] ?? login),
          id: 'routes/dashboard',
          imports: [sidebar, tabs],
          module: dashboard,
        };
      },
      { sidebar, tabs, dashboard },
    );
    await page.locator('#email').fill(TEST_USER.email);
    const password = page.locator('#password');
    await password.focus();
    expect(requested).toEqual([]);
    if (scenario === 'offline') {
      await page.context().setOffline(true);
      await page.waitForFunction(() => !navigator.onLine);
    }
    if (scenario === 'autofill') {
      await password.fill(TEST_USER.password);
    } else if (scenario === 'cleared autofill') {
      await password.evaluate((input: HTMLInputElement) => {
        input.value = 'temporary';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.waitForTimeout(250);
      expect(requested).toEqual([]);
      return;
    } else if (scenario === 'invalid password') {
      await password.fill('wrong-password');
    } else {
      await password.pressSequentially(TEST_USER.password);
    }
    const shared =
      scenario === 'settings' || scenario === 'save data'
        ? []
        : [sidebar, tabs];
    await expect
      .poll(() => requested.toSorted())
      .toEqual(
        ['typing', 'autofill', 'invalid password'].includes(scenario)
          ? shared
          : [],
      );
    if (scenario === 'offline') {
      await page.context().setOffline(false);
      await page.waitForFunction(() => navigator.onLine);
    }
    const expected = [
      'typing',
      'autofill',
      'offline',
      'invalid password',
    ].includes(scenario)
      ? [dashboard, ...shared]
      : shared;
    const dashboardRan = () => page.evaluate(() => 'dashboardRan' in window);
    try {
      await Promise.all([
        page.waitForRequest('**/login.data*'),
        page.getByRole('button', { name: 'Login', exact: true }).click(),
      ]);
      await expect.poll(() => requested.toSorted()).toEqual(expected);
      expect(await dashboardRan()).toBe(false);
    } finally {
      gate.resolve();
    }
    await expect(page.getByRole('alert')).toContainText(
      scenario === 'invalid password'
        ? 'Invalid email or password'
        : 'Check your connection',
    );
    expect(requested.toSorted()).toEqual(expected);
    expect(await dashboardRan()).toBe(false);
  });
}

test('sign up link preserves redirectTo param', async ({ page }) => {
  await page.goto('/login?redirectTo=%2Fcomposers');

  const signUpLink = page.getByRole('link', { name: 'Sign up' });
  await expect(signUpLink).toBeVisible();
  await expect(signUpLink).toHaveAttribute(
    'href',
    '/sign-up?redirectTo=%2Fcomposers',
  );
});

test('sign in link on signup page preserves redirectTo param', async ({
  page,
}) => {
  await page.goto('/sign-up?redirectTo=%2Fanalytics');

  const signInLink = page.getByRole('link', { name: 'Sign in' });
  await expect(signInLink).toBeVisible();
  await expect(signInLink).toHaveAttribute(
    'href',
    '/login?redirectTo=%2Fanalytics',
  );
});

test('malicious redirectTo is rejected and falls back to dashboard', async ({
  page,
}) => {
  await page.goto('/login?redirectTo=https://evil.com');

  const emailField = page.locator('#email');
  const passwordField = page.locator('#password');

  await emailField.waitFor({ state: 'visible', timeout: 10000 });
  await emailField.fill(TEST_USER.email);

  await passwordField.waitFor({ state: 'visible', timeout: 10000 });
  await passwordField.fill(TEST_USER.password);

  const loginButton = page.getByRole('button', { name: 'Login', exact: true });
  await loginButton.click();

  // Should fall back to dashboard, NOT redirect to evil.com
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await expect(page).toHaveURL(ROUTES.dashboard);
});

test('authenticated user visiting login with redirectTo is sent to target', async ({
  authenticatedPage,
}) => {
  // authenticatedPage is already logged in via fixture
  // Visit login with a redirectTo — should skip login and go to target
  await authenticatedPage.goto('/login?redirectTo=%2Fteam');

  await expect(authenticatedPage).toHaveURL(ROUTES.team);
});
