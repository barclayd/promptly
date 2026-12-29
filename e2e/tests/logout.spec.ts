import { authContext, cloudflareContext } from '../../app/context';
import { toRequestCookieHeader } from '../../app/lib/auth-cookies.server';
import { action as authAction } from '../../app/routes/api/auth';
import { action as logout } from '../../app/routes/logout';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  socialAuthPassword,
  withSocialAuth,
} from '../fixtures/social-auth';
import { TEST_USER } from '../helpers/test-data';

test('logout removes the signed session when the session list fails', async () => {
  await withSocialAuth(async ({ auth, context, db, callback }) => {
    await db.prepare('UPDATE user SET email_verified = 1').run();
    const other = await auth.api.signInEmail({
      body: { email: socialAuthEmail, password: socialAuthPassword },
      asResponse: true,
    });
    const social = await callback('google', '/dashboard');
    const active = (r: Response) =>
      auth.api.getSession({
        headers: { Cookie: toRequestCookieHeader(r) },
        query: { disableCookieCache: true },
      });
    expect(await active(other)).toBeTruthy();
    expect(await active(social)).toBeTruthy();

    const storage = auth.options.secondaryStorage;
    if (!storage) throw new Error('Expected session storage');
    let failed = false;
    storage.set = async () => {
      failed = true;
      throw new Error('Session list unavailable');
    };
    const url = new URL('/logout', socialAuthOrigin);
    const response = await logout({
      context,
      url,
      params: {},
      pattern: '/logout',
      request: new Request(url, {
        method: 'POST',
        headers: { Cookie: toRequestCookieHeader(social) },
      }),
    });
    expect(failed).toBe(true);
    expect(response.status).toBe(302);
    expect(
      response.headers
        .getSetCookie()
        .some((c) => c.includes('session_token=;')),
    ).toBe(true);
    expect(await active(social)).toBeNull();
    expect(await active(other)).toBeTruthy();
  });
});

test('sign-out keeps a failed session available for an explicit retry', async () => {
  await withSocialAuth(async ({ auth, context }) => {
    context.set(authContext, auth);
    const login = await auth.api.signInEmail({
      body: { email: socialAuthEmail, password: socialAuthPassword },
      asResponse: true,
    });
    const url = new URL('/api/auth/sign-out', socialAuthOrigin);
    const post = (cookie: string) =>
      authAction({
        context,
        url,
        params: {},
        pattern: '/api/auth/*',
        request: new Request(url, {
          method: 'POST',
          headers: {
            Origin: socialAuthOrigin,
            'Content-Type': 'application/json',
            Cookie: cookie,
          },
          body: '{}',
        }),
      });
    const storage = auth.options.secondaryStorage;
    if (!storage) throw new Error('Expected session storage');
    const original = storage.delete;
    storage.delete = async () => {
      throw new Error('Session deletion unavailable');
    };
    const { env } = context.get(cloudflareContext);
    const cache = env.AUTH_CACHE;
    let attempts = 0;
    env.AUTH_CACHE = new Proxy(cache, {
      get(target, name) {
        return name === 'delete'
          ? async () => {
              attempts++;
              throw new Error('Still unavailable');
            }
          : Reflect.get(target, name);
      },
    });
    const cookie = toRequestCookieHeader(login);
    const failed = await post(cookie);
    expect(failed.status).toBe(503);
    expect(failed.headers.getSetCookie()).toHaveLength(0);
    expect((await post('')).ok).toBe(true);
    expect(attempts).toBe(1);
    storage.delete = original;
    env.AUTH_CACHE = cache;
    expect((await post(cookie)).ok).toBe(true);
    expect(
      await auth.api.getSession({
        headers: { Cookie: cookie },
        query: { disableCookieCache: true },
      }),
    ).toBeNull();
  });
});

test('a dropped logout preserves the page and allows retry', async ({
  authenticatedPage: page,
}) => {
  const menu = page.getByRole('button', { name: TEST_USER.email });
  const logOut = async () => {
    await menu.click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
  };
  await page.route('**/logout.data*', (r) => r.abort('connectionclosed'), {
    times: 1,
  });
  await logOut();
  await expect(page.getByText(/Could not confirm logout/)).toBeVisible();
  await expect(menu).toBeVisible();
  await logOut();
  await expect(page).toHaveURL(/\/login$/);
});

test('password login and logout refresh the current account', async ({
  page,
}) => {
  await page.goto('/login');
  await page.waitForFunction(() => '__reactRouterDataRouter' in window);
  await page.locator('#email').fill(TEST_USER.email);
  await page.locator('#password').fill(TEST_USER.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');

  // The sidebar reads its user from the root loader.
  await page.getByRole('button', { name: TEST_USER.email }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  // The login screen must not retain the previous workspace for the next user.
  const root = await page.evaluate(() => {
    const router = Reflect.get(window, '__reactRouterDataRouter');
    const { user, subscription } = router.state.loaderData.root;
    return { user: !!user, subscription: !!subscription };
  });
  expect(root).toEqual({ user: false, subscription: false });
});
