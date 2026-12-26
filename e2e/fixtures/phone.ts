import { test as base } from './base';

export { expect } from './base';

export const test = base.extend({
  viewport: { width: 375, height: 667 },
  hasTouch: true,
  isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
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
