/**
 * bun scripts/stage-landing.ts <clean export of the current Pages deployment>
 * Publish landing-stage first, then landing-release. Neither is an input to
 * the next release. Keep the clean landing-pages export for that instead.
 */
import assert from 'node:assert/strict';
import { cp, lstat, readdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const previous = process.argv[2];
assert(previous, 'Supply the previous clean Pages export');
const current = 'build/landing-pages';
const stage = 'build/landing-stage';
const release = 'build/landing-release';

// Include only the fingerprinted public dependencies when crossing releases.
// Never transfer other documents, redirects, headers or unversioned files.
const assets = async (root: string) => {
  const paths = new Set<string>();
  const files = await readdir(root, { recursive: true });
  for (const required of [
    'index.html',
    'guides.html',
    'sitemap.xml',
    '_headers',
  ])
    assert(files.includes(required), `Missing ${required} in ${root}`);
  for (const filename of files) {
    if (!filename.endsWith('.html')) continue;
    const html = await readFile(`${root}/${filename}`, 'utf8');
    for (const [, path] of html.matchAll(
      /\/(assets\/[\w.-]+-[\w-]+\.(?:js|css)|fonts\/inter-public-[a-f0-9]+\.woff2)\b/g,
    ))
      paths.add(path);
  }
  for (const file of files)
    if (/^assets\/retry\/[\w.-]+\.js$/.test(file)) paths.add(file);
  assert(paths.size > 0, `No public assets in ${root}`);
  for (const path of paths)
    assert(files.includes(path), `Missing ${root}/${path}`);
  return paths;
};

assert(
  ![current, stage, release].some(
    (path) => resolve(previous) === resolve(path),
  ),
);
const oldPaths = await assets(previous);
const newPaths = await assets(current);

// Refuse to overwrite anything served at an immutable URL.
const prepare = async (
  base: string,
  extra: string,
  paths: Set<string>,
  output: string,
) => {
  await rm(output, { force: true, recursive: true });
  await cp(base, output, {
    recursive: true,
    filter: async (path) => {
      assert(!(await lstat(path)).isSymbolicLink(), `Unexpected link: ${path}`);
      return true;
    },
  });
  for (const path of paths) {
    const source = `${extra}/${path}`;
    const target = `${output}/${path}`;
    if (await Bun.file(target).exists()) {
      assert(
        (await readFile(source)).equals(await readFile(target)),
        `Conflicting assets: ${path}`,
      );
    } else {
      await cp(source, target);
      console.log(`Added ${target}`);
    }
  }
};
await prepare(previous, current, newPaths, stage);
await prepare(current, previous, oldPaths, release);
