import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const inventory = 'app-assets.json';
const asset = /^[\w][\w.-]*-[\w-]{8}\.(?:css|js)$/;
const digest = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

const production = (path: string) =>
  fetch(`https://app.promptlycms.com/${path}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });

// Snapshot only this build's immutable browser files. Including previously
// retained files here would keep every historical release forever.
export const writeInventory = async (client: string, files: string[]) => {
  const hashes: Record<string, string> = {};
  for (const file of files) {
    if (!asset.test(file)) continue;
    hashes[file] = digest(await readFile(join(client, 'assets', file)));
  }
  await writeFile(join(client, inventory), JSON.stringify(hashes));
  return hashes;
};

// Open tabs can still request the previous release's lazy chunks. Only
// retrieve missing public fingerprints, never HTML, source maps or user data.
export const retainPreviousAssets = async (
  client: string,
  current: Record<string, string>,
  get = production,
) => {
  const response = await get(inventory);
  if (response.status === 404) return;
  assert(response.ok, `Previous inventory: HTTP ${response.status}`);
  const previous = (await response.json()) as Record<string, string>;
  const entries = Object.entries(previous);
  assert(entries.length <= 1000, 'Unexpected app asset count');
  for (const [name, hash] of entries) {
    assert(
      asset.test(name) &&
        typeof hash === 'string' &&
        /^[0-9a-f]{64}$/.test(hash),
      'Invalid app asset',
    );
    if (current[name])
      assert.equal(current[name], hash, `Asset changed at ${name}`);
  }
  const pending = entries.filter(([name]) => !current[name]);
  for (let i = 0; i < pending.length; i += 6) {
    await Promise.all(
      pending.slice(i, i + 6).map(async ([name, hash]) => {
        const file = await get(`assets/${name}`);
        assert(file.ok, `Previous asset ${name}: HTTP ${file.status}`);
        const bytes = new Uint8Array(await file.arrayBuffer());
        assert.equal(digest(bytes), hash, `Invalid contents for ${name}`);
        await writeFile(join(client, 'assets', name), bytes, { flag: 'wx' });
      }),
    );
  }
  console.log(`Retained ${pending.length} previous app assets`);
};
