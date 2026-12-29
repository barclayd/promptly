import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { retainPreviousAssets, writeInventory } from '../../scripts/app-assets';
import { retryMissingAsset } from '../../workers/asset-retry';
import { expect, test } from '../fixtures/base';

test('keep one release of verified app assets without replacing current files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'app-assets-'));
  try {
    const assets = join(root, 'assets');
    await mkdir(assets);
    const old = 'editor-aBCde123.js';
    const css = 'root-BCDeF234.css';
    const current = 'editor-BCDeF234.js';
    await writeFile(join(assets, old), 'old editor');
    await writeFile(join(assets, css), 'style');
    const previous = await writeInventory(root, [
      old,
      css,
      'login.html',
      'app.js.map',
    ]);
    expect(Object.keys(previous)).toEqual([old, css]);
    await rm(join(assets, old));
    await writeFile(join(assets, current), 'new editor');
    const hashes = await writeInventory(root, [current, css]);
    const calls: string[] = [];
    const get = async (path: string) => {
      calls.push(path);
      return path === 'app-assets.json'
        ? Response.json(previous)
        : new Response('old editor');
    };
    await retainPreviousAssets(root, hashes, get);
    expect(calls).toEqual(['app-assets.json', `assets/${old}`]);
    expect(await readFile(join(assets, old), 'utf8')).toBe('old editor');
    expect(await readFile(join(assets, current), 'utf8')).toBe('new editor');
    expect(
      JSON.parse(await readFile(join(root, 'app-assets.json'), 'utf8')),
    ).toEqual(hashes);
    await rm(join(assets, old));
    await expect(
      retainPreviousAssets(root, hashes, async (path) =>
        path === 'app-assets.json'
          ? Response.json(previous)
          : new Response('wrong script'),
      ),
    ).rejects.toThrow('Invalid contents');
    await expect(
      retainPreviousAssets(root, hashes, async () =>
        Response.json({ [`../${old}`]: previous[old] }),
      ),
    ).rejects.toThrow('Invalid app asset');
    expect(await readdir(assets)).not.toContain(old);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const app = 'https://app.promptlycms.com';
const script = '/assets/code-block.client-B8DY9idM.js';

test('a missing script gets three chances to reach a compatible version', async () => {
  let url = new URL(script, app);
  for (const attempt of [1, 2, 3]) {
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
  const fallback = new URL('/app-retry/manifest-7b4a1561.js', app);
  expect((await retryMissingAsset('GET', fallback))?.status).toBe(307);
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
    '/app-retry/nested/root-BTvJJ3Ay.js',
    `${script}?asset-retry=4`,
    `${script}?asset-retry=1&asset-retry=1`,
    `${script}?asset-retry=1&v=1`,
  ]) {
    expect(await retryMissingAsset('GET', new URL(path, app))).toBeNull();
  }
});
