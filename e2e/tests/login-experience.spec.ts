import { loginExperience } from '../../workers/login-experience';
import { expect, test } from '../fixtures/base';
import { TEST_USER } from '../helpers/test-data';

const endpoint = '/api/diagnostics/login';

test('a login commits one anonymous timing after the dashboard opens', async ({
  page,
}) => {
  const diagnostics: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === endpoint)
      diagnostics.push(request.method());
  });
  await page.goto('/login');
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === endpoint,
  );
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(204);
  const headers = await result.request().allHeaders();
  expect(headers.cookie).toBeUndefined();
  expect(headers.referer).toBeUndefined();
  const payload = result.request().postDataJSON();
  expect(payload).toEqual([
    'ready',
    expect.any(Number),
    expect.any(Number),
    expect.any(Number),
  ]);
  expect(payload[1]).toBeLessThanOrEqual(payload[2]);
  expect(payload[3]).toBeGreaterThanOrEqual(0);
  await expect(page).toHaveURL('/dashboard');
  await expect(
    page.getByRole('button', { name: 'Toggle sidebar' }),
  ).toBeVisible();
  expect(diagnostics).toEqual(['POST']);
});

test('a privacy signal suppresses diagnostics and leaves sign-in intact', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
  );
  let requests = 0;
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === endpoint) requests++;
  });
  await page.goto('/login');
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  expect(requests).toBe(0);
});

test('the diagnostic endpoint rejects untrusted or malformed events', async () => {
  const url = new URL(endpoint, 'https://app.promptlycms.com');
  const valid = '["ready",30,100,20]';
  const submit = async (body: string, extra: Record<string, string> = {}) => {
    const request = new Request(url, {
      method: 'POST',
      headers: {
        Origin: url.origin,
        'Content-Type': 'application/json',
        'Content-Length': String(body.length),
        ...extra,
      },
      body,
    });
    return (await loginExperience(request, url)).status;
  };
  for (const body of [
    '{}',
    '[',
    '["ready",0,10,0,5]',
    '["ready",1,20,0]',
    '["other",0,0,-1]',
    '["ready",20,10,0]',
    '["ready",20,60010,0]',
    '["ready",20,50,60]',
    '["ready",20,40,"private"]',
    ' '.repeat(50) + valid,
  ]) {
    expect(await submit(body)).toBe(400);
  }
  expect(await submit(valid, { Origin: 'https://example.org' })).toBe(400);
  expect(await submit(valid, { 'Sec-Fetch-Site': 'cross-site' })).toBe(400);
  expect(await submit(valid, { Cookie: 'session=test' })).toBe(400);
  expect(await submit(valid, { 'Content-Length': '' })).toBe(400);
  expect(await submit(valid, { 'Content-Type': 'text/plain' })).toBe(400);
  expect(await submit(valid, { 'Sec-GPC': '1' })).toBe(204);
});

test('a successful login redirected away from the dashboard ends the timer', async ({
  page,
}) => {
  // Return a real React Router redirect from the workspace loader. The
  // dashboard never commits, just as when the user must accept an invite.
  await page.route('**/dashboard.data*', async (route) => {
    const url = new URL(
      '/onboarding/setup-workspace.data?redirectTo=%2Fsettings',
      route.request().url(),
    );
    const response = await route.fetch({ url: url.href });
    await route.fulfill({ response });
  });
  await page.goto('/login');
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  const diagnostics: unknown[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === endpoint)
      diagnostics.push(r.postDataJSON());
  });
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL('/settings');
  await expect
    .poll(() => diagnostics, { timeout: 3000 })
    .toEqual([['interrupted', expect.any(Number), expect.any(Number), -1]]);
});

test('a failed dashboard load can retry without posting the password again', async ({
  page,
}) => {
  let submissions = 0;
  const reports: unknown[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === endpoint) reports.push(request.postDataJSON());
    if (path === '/login.data' && request.method() === 'POST') submissions++;
  });
  await page.route('**/dashboard.data*', (route) =>
    route.fulfill({ status: 503, body: 'Temporary upstream failure' }),
  );
  await page.goto('/login');
  await page.waitForFunction(() => '__reactRouterDataRouter' in window);
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();

  const retry = page.getByRole('link', { name: 'Try again' });
  await expect(retry).toHaveAttribute('href', '/dashboard');
  await expect
    .poll(() => reports)
    .toEqual([['unavailable', expect.any(Number), expect.any(Number), -1]]);
  const navigations: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) navigations.push(request.method());
  });
  await page.context().setOffline(true);
  try {
    await expect(page.getByRole('alert')).toContainText('You’re offline');
    await expect(retry).toHaveCount(0);
  } finally {
    await page.context().setOffline(false);
  }
  await expect(retry).toHaveAttribute('href', '/dashboard');
  expect(navigations).toEqual([]);
  await retry.press('Enter');
  await expect(page).toHaveURL('/dashboard');
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  expect(navigations).toEqual(['GET']);
  expect(submissions).toBe(1);
  expect(reports).toHaveLength(1);
});
