import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { retainPreviousAssets, writeInventory } from './app-assets';

// Browsers remember failed module URLs for the lifetime of the document.
// Keep relative imports together at fresh URLs outside the Pages export.
export const buildAppRetry = async (client: string) => {
  const assets = join(client, 'assets');
  const output = join(client, 'app-retry');
  const files = await readdir(assets);
  const startup = await readFile('scripts/app-retry.js', 'utf8');
  assert.equal(
    files.filter((name) => /^manifest-[\w-]+\.js$/.test(name)).length,
    1,
  );
  const current = await writeInventory(client, files);
  if (
    process.env.WORKERS_CI === '1' &&
    process.env.WORKERS_CI_BRANCH === 'main'
  ) {
    // A production outage must not prevent deploying its fix.
    await retainPreviousAssets(client, current).catch((error) => {
      console.warn('Could not retain all previous app assets', error);
    });
  }
  await mkdir(output, { recursive: true });
  for (const name of await readdir(assets)) {
    if (!name.endsWith('.js')) continue;
    const code = await readFile(join(assets, name), 'utf8');
    // Only the route manifest and Vite's preload lists use non-relative paths.
    // CSS, images and fonts keep their original URLs.
    const retry = code.replaceAll(
      /"(\/?)assets\/([\w.-]+\.js)"/g,
      '"$1app-retry/$2"',
    );
    const manifest = name.startsWith('manifest-');
    if (manifest) assert(retry.startsWith('window.__reactRouterManifest='));
    await writeFile(
      join(output, name),
      manifest ? `${retry}\n${startup}` : retry,
    );
  }
};
