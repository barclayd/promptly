/**
 * Run against the local production Worker with the same fixtures as e2e.
 * bunx wrangler dev --local --port 8787 --var BETTER_AUTH_URL:http://localhost:8787
 * bun scripts/check-app-startup.ts
 */
import assert from 'node:assert/strict';
import { chromium, expect, firefox, webkit } from '@playwright/test';
import { TEST_USER } from '../e2e/helpers/test-data';

const origin = 'http://localhost:8787';

for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch();
  try {
    for (const missing of ['none', 'auth-form', 'entry.client', 'app']) {
      const page = await browser.newPage({ baseURL: origin });
      const retry = Promise.withResolvers<void>();
      const documents: string[] = [];
      const errors: string[] = [];
      const submissions: string[] = [];
      const recovered: string[] = [];
      let blocked = 0;
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => {
        localStorage.setItem('promptly:onboarding-skipped:test', '1');
      });
      await page.route('**/*', async (route) => {
        const request = route.request();
        const { origin: host, pathname, searchParams } = new URL(request.url());
        if (host !== origin) return route.abort();
        if (request.isNavigationRequest()) documents.push(pathname);
        if (request.method() === 'POST' && pathname.startsWith('/login'))
          submissions.push(pathname);
        if (pathname.startsWith(`/assets/${missing}-`)) {
          if (searchParams.get('asset-retry') === '1') {
            recovered.push(pathname);
            return route.continue();
          }
          blocked++;
          if (missing === 'auth-form') return route.abort('failed');
          if (missing === 'app') return route.fulfill({ status: 503 });
          return route.fulfill({ status: 404, body: 'Missing module' });
        }
        if (pathname.startsWith('/app-retry/')) {
          recovered.push(pathname);
          await retry.promise;
        }
        return route.continue();
      });
      try {
        await page.goto('/login', { waitUntil: 'domcontentloaded' });
        const email = page.locator('#email');
        const password = page.locator('#password');
        await email.fill(TEST_USER.email);
        await password.fill(TEST_USER.password);
        retry.resolve();
        await page.waitForFunction(() => '__reactRouterDataRouter' in window);
        await expect(email).toHaveValue(TEST_USER.email);
        await expect(password).toHaveValue(TEST_USER.password);
        await page.getByRole('button', { name: 'Login', exact: true }).click();
        await expect(page).toHaveURL('/dashboard', { timeout: 20000 });
        await expect(
          page.getByRole('button', { name: 'Toggle sidebar' }),
        ).toBeVisible();
        await page
          .getByRole('link', { name: 'Prompts', exact: true })
          .first()
          .click();
        await expect(page).toHaveURL('/prompts');
        await page.locator('a[href^="/prompts/"]').first().click();
        await expect(
          page.getByText('System Prompt', { exact: true }).first(),
        ).toBeVisible({ timeout: 15000 });
        assert.deepEqual(documents, ['/login']);
        assert.equal(blocked > 0, missing !== 'none');
        assert.equal(recovered.length > 0, missing !== 'none');
        if (missing === 'app') assert.equal(recovered.length, 1);
        assert.deepEqual(submissions, ['/login.data']);
        assert.deepEqual(errors, []);
        console.log(
          engine.name(),
          missing,
          'login, dashboard and editor passed',
        );
      } finally {
        retry.resolve();
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
