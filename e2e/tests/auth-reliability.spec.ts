import { getRecoveryLink } from '../../app/lib/auth.server';
import { action as signUp } from '../../app/routes/auth/sign-up';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  withSocialAuth,
} from '../fixtures/social-auth';
import { TEST_USER } from '../helpers/test-data';

test('a rejected login keeps the deep link and lets the user correct the form', async ({
  page,
}) => {
  const destination = '/settings?tab=mcp#connections';
  await page.goto(destination);
  await expect(page.locator('input[name=redirectTo]').first()).toHaveValue(
    destination,
  );
  await page.locator('#email').fill('unknown@example.test');
  await page.locator('#password').fill('invalid-sign-in');
  const submit = page.getByRole('button', { name: 'Login', exact: true });
  await submit.click();
  await expect(page.getByRole('alert')).toHaveText(
    'Invalid email or password.',
  );
  await expect(page.locator('#email')).toHaveValue('unknown@example.test');
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  await submit.click();
  await expect(page).toHaveURL(destination);
  await page.goto('/sign-up?redirectTo=%2Fteam');
  await expect(page).toHaveURL('/team');
});

test('a slow then failed login remains recoverable without losing the input', async ({
  page,
}) => {
  await page.goto('/login?redirectTo=%2Fteam');
  const gate = Promise.withResolvers<void>();
  await page.route(
    '**/login.data*',
    async (route) => {
      await gate.promise;
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  const submit = page.getByRole('button', { name: 'Login', exact: true });
  await submit.click();
  try {
    await expect(
      page.getByRole('button', { name: 'Logging in...' }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Login with Google' }),
    ).toBeDisabled();
  } finally {
    gate.resolve();
  }
  await expect(page.getByRole('alert')).toContainText('Check your connection');
  await expect(page.locator('#email')).toHaveValue(TEST_USER.email);
  await submit.click();
  await expect(page).toHaveURL('/team');
});

test('sign-up rejects a blank display name and a mismatched confirmation', async ({
  page,
}) => {
  await page.goto('/sign-up?redirectTo=%2Fteam');
  await page.locator('#name').fill('   ');
  await page.locator('#email').fill('example@example.test');
  await page.locator('#password').fill('ExamplePassword');
  await page.locator('#confirmPassword').fill('mismatch');
  await page
    .getByRole('button', { name: 'Create Account', exact: true })
    .click();
  await expect(page.getByText('Name is required')).toBeVisible();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/login?redirectTo=%2Fteam',
  );
});

test('an expired mutation returns to the referring app page, never the action or another site', async ({
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin;
  for (const [referer, expected] of [
    [`${origin}/settings?tab=mcp`, '/settings?tab=mcp'],
    ['https://example.org/account', '/dashboard'],
    [`${origin}/logout`, '/dashboard'],
  ]) {
    const response = await request.post('/api/user-state', {
      headers: { Origin: origin, Referer: referer },
      maxRedirects: 0,
      form: {},
    });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe(
      `/login?redirectTo=${encodeURIComponent(expected)}`,
    );
  }
});

test('recovery keeps the destination, explains unavailable delivery and allows another attempt', async ({
  page,
}) => {
  const target = '/settings?tab=mcp';
  await page.goto(`/login?redirectTo=${encodeURIComponent(target)}`);
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(
    page.getByRole('heading', { name: 'Forgot your password?' }),
  ).toBeVisible();
  let attempts = 0;
  await page.route('**/api/auth/request-password-reset', async (route) => {
    const body = route.request().postDataJSON();
    const callback = new URL(body.redirectTo);
    expect(callback.origin).toBe(new URL(page.url()).origin);
    expect(callback.pathname).toBe('/login');
    expect(callback.searchParams.get('mode')).toBe('reset');
    expect(callback.searchParams.get('redirectTo')).toBe(target);
    attempts++;
    await route.fulfill(
      attempts === 1
        ? { status: 400, json: { code: 'RESET_PASSWORD_DISABLED' } }
        : { json: { status: true } },
    );
  });
  await page.locator('#email').fill('placeholder@example.test');
  const submit = page.getByRole('button', { name: 'Send reset link' });
  await submit.click();
  await expect(page.getByRole('alert')).toContainText(
    'Password reset is unavailable',
  );
  await submit.click();
  await expect(page.getByRole('status')).toContainText('If an account matches');
  await page.getByRole('link', { name: 'Back to login' }).click();
  await expect(page.locator('input[name=redirectTo]').first()).toHaveValue(
    target,
  );
});

test('expired recovery links can be replaced, and successful resets remove the token', async ({
  page,
}) => {
  await page.goto('/login?mode=reset&error=INVALID_TOKEN&redirectTo=%2Fteam');
  await page.getByRole('link', { name: 'Request a new link' }).click();
  await expect(
    page.getByRole('button', { name: 'Send reset link' }),
  ).toBeVisible();
  await page.route('**/api/auth/reset-password', (route) => {
    const { token } = route.request().postDataJSON();
    return route.fulfill(
      token === 'expired'
        ? { status: 400, json: { code: 'INVALID_TOKEN' } }
        : { json: { status: true } },
    );
  });
  for (const token of ['expired', 'fresh']) {
    await page.goto(`/login?mode=reset&redirectTo=%2Fteam&token=${token}`);
    await page.locator('#password').fill('NewExamplePassword');
    await page.locator('#confirmPassword').fill('Mismatch');
    const submit = page.getByRole('button', { name: 'Save new password' });
    await submit.click();
    await expect(page.getByRole('alert')).toContainText(
      'Passwords do not match',
    );
    await page.locator('#confirmPassword').fill('NewExamplePassword');
    await submit.click();
    if (token === 'expired')
      await expect(page.getByRole('alert')).toContainText(
        'invalid or has expired',
      );
  }
  await expect(page).toHaveURL('/login?redirectTo=%2Fteam');
  await expect(page.getByRole('status')).toContainText('Password updated');
});

test('a rejected sign-up does not start a session or disclose the existing account', async () => {
  await withSocialAuth(async ({ context }) => {
    const url = new URL('/sign-up', socialAuthOrigin);
    const result = await signUp({
      context,
      params: {},
      pattern: '/sign-up',
      url,
      request: new Request(url, {
        method: 'POST',
        body: new URLSearchParams({
          name: 'Example user',
          email: socialAuthEmail,
          password: 'AnotherExamplePassword',
          confirmPassword: 'AnotherExamplePassword',
        }),
      }),
    });
    expect(result).toMatchObject({
      init: { status: 400 },
      data: {
        errors: {
          form: [
            'We couldn’t create this account. Try signing in or resetting your password.',
          ],
        },
      },
    });
  });
});

test('Better Auth disables unconfigured delivery and consumes a recovery link only once', async () => {
  // This disposable D1 database never contacts a mail provider.
  await withSocialAuth(async ({ auth }) => {
    const body = {
      email: socialAuthEmail,
      redirectTo: `${socialAuthOrigin}/login?mode=reset&redirectTo=%2Fteam`,
    };
    const disabled = await auth.api.requestPasswordReset({
      body,
      asResponse: true,
    });
    expect(disabled.status).toBe(400);
    expect(await disabled.json()).toMatchObject({
      code: 'RESET_PASSWORD_DISABLED',
    });
    const options = (await auth.$context).options.emailAndPassword;
    if (!options) throw new Error('Password authentication must be enabled');
    let link = '';
    options.sendResetPassword = async ({ url }) => {
      link = getRecoveryLink(url);
    };
    const unknown = await auth.api.requestPasswordReset({
      body: { ...body, email: 'unregistered@example.test' },
    });
    expect(link).toBe('');
    const ok = await auth.api.requestPasswordReset({ body });
    expect(ok).toEqual(unknown);
    expect(ok.status).toBe(true);
    const external = new URL(link);
    external.searchParams.set('callbackURL', 'https://appleid.apple.com/');
    expect(
      new URL(getRecoveryLink(external.href)).searchParams.get('callbackURL'),
    ).toBe(`${socialAuthOrigin}/login?mode=reset`);
    const callback = await auth.handler(new Request(link));
    const landing = new URL(callback.headers.get('Location') ?? '');
    expect(landing.origin).toBe(socialAuthOrigin);
    expect(landing.searchParams.get('mode')).toBe('reset');
    expect(landing.searchParams.get('redirectTo')).toBe('/team');
    const token = landing.searchParams.get('token');
    if (!token) throw new Error('Missing recovery token');
    const reset = () =>
      auth.api.resetPassword({
        body: { token, newPassword: 'DisposableExample-123' },
        asResponse: true,
      });
    expect((await reset()).ok).toBe(true);
    expect((await reset()).status).toBe(400);
    const reused = await auth.handler(new Request(link));
    expect(
      new URL(reused.headers.get('Location') ?? '').searchParams.get('error'),
    ).toBe('INVALID_TOKEN');
    expect(
      (
        await auth.api.signInEmail({
          body: { email: socialAuthEmail, password: 'DisposableExample-123' },
          asResponse: true,
        })
      ).ok,
    ).toBe(true);
  });
});
