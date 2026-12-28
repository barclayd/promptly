import { retryMissingAsset } from '../../workers/asset-retry';
import { expect, test } from '../fixtures/base';

const app = 'https://app.promptlycms.com';
const script = '/assets/code-block.client-B8DY9idM.js';

test('a missing script gets two chances to reach a compatible version', async () => {
  let url = new URL(script, app);
  for (const attempt of [1, 2]) {
    const response = await retryMissingAsset('GET', url);
    expect(response?.status).toBe(307);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    url = new URL(response?.headers.get('Location') ?? '', url);
    expect(url.href).toBe(`${app}${script}?asset-retry=${attempt}`);
  }

  const failed = await retryMissingAsset('GET', url);
  expect(failed?.status).toBe(404);
  expect(failed?.headers.has('Location')).toBe(false);
  expect(failed?.headers.get('Cache-Control')).toBe('no-store');
  expect(failed?.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await failed?.text()).toBe('Not Found');
});

test('only retry fingerprinted app scripts and stylesheets', async () => {
  const style = new URL('/assets/root-B_erV4-H.css', app);
  expect((await retryMissingAsset('GET', style))?.status).toBe(307);
  for (const method of ['HEAD', 'POST', 'PUT']) {
    expect(await retryMissingAsset(method, style)).toBeNull();
  }
  for (const path of [
    `https://promptlycms.com${script}`,
    '/login',
    '/assets/login.js',
    '/assets/user-1-CFpJRgGC.webp',
    '/assets/nested/root-BTvJJ3Ay.js',
    '/assets/login-CeTxB1fA.js.map',
    `${script}?v=1`,
    `${script}?asset-retry=3`,
    `${script}?asset-retry=1&asset-retry=1`,
    `${script}?asset-retry=1&v=1`,
  ]) {
    expect(await retryMissingAsset('GET', new URL(path, app))).toBeNull();
  }
});
