import type { Page, Request } from '@playwright/test';
import { expect, test } from '../fixtures/base';
import { TEST_USER } from '../helpers/test-data';

const isCheck = (request: Request) =>
  request.method() === 'HEAD' &&
  new URL(request.url()).pathname === '/site.webmanifest';

const withStalledDashboard = async (
  page: Page,
  run: (requests: string[], finish: () => void) => Promise<void>,
  mode: 'data saver' | 'online' | 'hidden' | 'offline' = 'data saver',
) => {
  const login = Promise.withResolvers<void>();
  const dashboard = Promise.withResolvers<void>();
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (
      ['/login.data', '/dashboard.data', '/dashboard'].includes(path) ||
      isCheck(request)
    )
      requests.push(`${request.method()} ${path}`);
  });
  await page.route('**/login.data*', async (route) => {
    await login.promise;
    await route.continue();
  });
  await page.route('**/dashboard.data*', async (route) => {
    await dashboard.promise;
    await route.continue();
  });

  await page.addInitScript((saveData) => {
    Object.defineProperty(navigator, 'connection', { value: { saveData } });
  }, mode === 'data saver');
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
    expect(requests).toEqual(['POST /login.data', 'GET /dashboard.data']);
    if (mode === 'offline') await page.context().setOffline(true);
    if (mode === 'hidden')
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true });
      });
    const warm = mode === 'online' && page.waitForRequest(isCheck);
    await page.clock.fastForward(1500);
    await expect(link).toBeVisible();
    if (warm) {
      const headers = await (await warm).allHeaders();
      expect(headers.cookie).toBeUndefined();
      expect(headers.authorization).toBeUndefined();
      expect(headers.referer).toBeUndefined();
    } else {
      expect(requests).toHaveLength(2);
    }
    await run(requests, dashboard.resolve);
  } finally {
    login.resolve();
    dashboard.resolve();
  }
};

test('a stalled dashboard opens after reconnecting without resubmitting the password', async ({
  page,
  context,
}) => {
  await withStalledDashboard(page, async (requests) => {
    const link = page.getByRole('link', { name: 'Open dashboard' });
    await context.setOffline(true);
    await link.click();
    await expect(
      page.getByText('Check your connection and try again.'),
    ).toBeVisible();
    await expect(link).toBeEnabled();
    expect(requests).toHaveLength(2);
    await context.setOffline(false);
    const check = page.waitForRequest(isCheck);
    await link.press('Enter');
    const headers = await (await check).allHeaders();
    expect(headers.cookie).toBeUndefined();
    expect(headers.referer).toBeUndefined();
    await expect(page).toHaveURL('/dashboard');
    await expect(
      page.getByRole('button', { name: TEST_USER.email }),
    ).toBeVisible();
    expect(requests).toEqual([
      'POST /login.data',
      'GET /dashboard.data',
      'HEAD /site.webmanifest',
      'GET /dashboard',
    ]);
  });
});

for (const action of [
  'manual override',
  'reconnect',
  'original completes',
  'still offline',
]) {
  test(`a timed out dashboard check handles ${action}`, async ({ page }) => {
    const check = Promise.withResolvers<void>();
    let count = 0;
    await page.route('**/site.webmanifest', async (route) => {
      if (!isCheck(route.request())) return route.continue();
      if (++count === 2 && action === 'reconnect')
        return route.fulfill({ status: 200 });
      await check.promise;
      await route.abort();
    });
    try {
      await withStalledDashboard(page, async (requests, finish) => {
        const link = page.getByRole('link', { name: 'Open dashboard' });
        await link.click();
        await expect(link).toBeDisabled();
        await link.dispatchEvent('click');
        const fallback = page.getByRole('link', { name: 'Open anyway' });
        await expect(fallback).toBeVisible();
        await expect(
          page.getByText('Still checking your connection'),
        ).toBeVisible();
        await expect(page).toHaveURL('/login');
        expect(requests.slice(2)).toEqual(['HEAD /site.webmanifest']);
        if (action === 'manual override') {
          await fallback.click();
        } else if (action === 'original completes') {
          finish();
          await expect(page).toHaveURL('/dashboard');
          await page.clock.fastForward(4000);
          expect(requests).toHaveLength(3);
          return;
        } else {
          await page.clock.fastForward(4000);
          if (action === 'still offline') {
            await expect(
              page.getByText('Couldn’t confirm the connection.'),
            ).toBeVisible();
            await page.clock.fastForward(10000);
            await expect(fallback).toBeEnabled();
            expect(requests.slice(3)).toEqual(['HEAD /site.webmanifest']);
            return;
          }
        }
        await expect(page).toHaveURL('/dashboard');
        expect(requests.slice(3)).toEqual(
          action === 'reconnect'
            ? ['HEAD /site.webmanifest', 'GET /dashboard']
            : ['GET /dashboard'],
        );
      });
    } finally {
      check.resolve();
    }
  });
}

test('a failed dashboard check does not retry automatically', async ({
  page,
}) => {
  await page.route('**/site.webmanifest', (route) =>
    isCheck(route.request())
      ? route.fulfill({ status: 503 })
      : route.continue(),
  );
  await withStalledDashboard(page, async (requests) => {
    await page.getByRole('link', { name: 'Open dashboard' }).click();
    await expect(
      page.getByText('Couldn’t confirm the connection.'),
    ).toBeVisible();
    await page.clock.fastForward(10000);
    expect(requests.slice(2)).toEqual(['HEAD /site.webmanifest']);
  });
});

test('a late connection check cannot replace a dashboard that finished loading', async ({
  page,
}) => {
  const check = Promise.withResolvers<void>();
  await page.route('**/site.webmanifest', async (route) => {
    if (!isCheck(route.request())) return route.continue();
    await check.promise;
    await route.fulfill({ status: 200 });
  });
  try {
    await withStalledDashboard(page, async (requests, finish) => {
      const link = page.getByRole('link', { name: 'Open dashboard' });
      await link.click();
      await expect(link).toBeDisabled();
      finish();
      await expect(page).toHaveURL('/dashboard');
      await expect(link).toBeHidden();
      const response = page.waitForResponse((response) =>
        isCheck(response.request()),
      );
      check.resolve();
      await response;
      await expect(
        page.getByRole('button', { name: TEST_USER.email }),
      ).toBeVisible();
      expect(requests).toEqual([
        'POST /login.data',
        'GET /dashboard.data',
        'HEAD /site.webmanifest',
      ]);
    });
  } finally {
    check.resolve();
  }
});

for (const mode of ['hidden', 'offline'] as const) {
  test(`the early dashboard check skips ${mode} pages`, async ({ page }) => {
    await withStalledDashboard(
      page,
      async (requests) => {
        await page.clock.fastForward(10000);
        expect(requests).toHaveLength(2);
      },
      mode,
    );
  });
}

for (const action of ['open', 'disconnect', 'finish', 'ignore']) {
  test(`an early dashboard check handles ${action}`, async ({
    page,
    context,
  }) => {
    const check = Promise.withResolvers<void>();
    await page.route('**/site.webmanifest', async (route) => {
      if (!isCheck(route.request())) return route.continue();
      await check.promise;
      await route.fulfill({ status: 200 });
    });
    try {
      await withStalledDashboard(
        page,
        async (requests, finish) => {
          const link = page.getByRole('link', { name: 'Open dashboard' });
          if (action === 'ignore') {
            await page.clock.fastForward(10000);
            await expect(link).toBeEnabled();
          } else {
            if (action === 'open') await page.clock.fastForward(950);
            await link.press('Enter');
            await expect(link).toBeDisabled();
            if (action === 'disconnect') {
              await context.setOffline(true);
              await expect(
                page.getByText('Check your connection and try again.'),
              ).toBeVisible();
              await context.setOffline(false);
            } else if (action === 'finish') {
              finish();
              await expect(page).toHaveURL('/dashboard');
            } else {
              // The early timer would have expired, but clicking renewed it.
              await page.clock.fastForward(1150);
              await expect(link).toBeDisabled();
            }
          }
          check.resolve();
          if (action === 'open') {
            await expect(page).toHaveURL('/dashboard');
            expect(requests.slice(2)).toEqual([
              'HEAD /site.webmanifest',
              'GET /dashboard',
            ]);
          } else {
            await page.clock.fastForward(10000);
            expect(requests.slice(2)).toEqual(['HEAD /site.webmanifest']);
            if (action !== 'finish') await expect(page).toHaveURL('/login');
          }
        },
        'online',
      );
    } finally {
      check.resolve();
    }
  });
}

for (const status of [200, 503]) {
  test(`a completed ${status} check is never reused on click`, async ({
    page,
  }) => {
    let count = 0;
    await page.route('**/site.webmanifest', (route) =>
      isCheck(route.request())
        ? route.fulfill({ status: ++count === 1 ? status : 503 })
        : route.continue(),
    );
    const completed = page.waitForResponse((response) =>
      isCheck(response.request()),
    );
    await withStalledDashboard(
      page,
      async (requests) => {
        await completed;
        await page.getByRole('link', { name: 'Open dashboard' }).click();
        await expect(
          page.getByText('Couldn’t confirm the connection.'),
        ).toBeVisible();
        await expect(page).toHaveURL('/login');
        expect(requests.slice(2)).toEqual([
          'HEAD /site.webmanifest',
          'HEAD /site.webmanifest',
        ]);
      },
      'online',
    );
  });
}
