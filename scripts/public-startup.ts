import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';

// A failed ES module stays failed for this document. A new entry URL alone
// can't recover a missing nested import, so give the whole public module
// graph a second path. Relative imports stay within that graph.
export const publicStartup = async (output: string) => {
  const directory = `${output}/assets/retry`;
  await mkdir(directory, { recursive: true });
  const copied = new Set<string>();

  return async (html: string) => {
    const scripts = [
      ...html.matchAll(/<script type="module" async="">(.*?)<\/script>/gs),
    ];
    assert.equal(scripts.length, 1, 'Expected one React Router bootstrap');
    const [script, source] = scripts[0];
    const entry = /import\("\/assets\/entry\.client-[\w-]+\.js"\);$/;
    assert.match(source, entry);
    assert.match(source, /import \* as route0 from "\/assets\/root-/);
    for (const [, name] of source.matchAll(
      /"\/assets\/(?!manifest-)([\w.-]+\.js)"/g,
    )) {
      if (copied.has(name)) continue;
      await copyFile(`${output}/assets/${name}`, `${directory}/${name}`);
      copied.add(name);
    }

    // Preserve the manifest and route IDs. Only the actual imports need
    // fresh URLs. This fallback has no retry handler of its own.
    const fallback = source.replaceAll(/(from |import\()"\/assets\//g, '$1"./');
    const hash = createHash('sha256')
      .update(fallback)
      .digest('hex')
      .slice(0, 10);
    const file = `start-${hash}.js`;
    if (!copied.has(file)) {
      await writeFile(`${directory}/${file}`, fallback, { flag: 'wx' });
      copied.add(file);
    }

    // An inline module's error covers static imports. The client entry is
    // loaded dynamically and reports failure through its promise instead.
    const retry = `setTimeout(()=>import('/assets/retry/${file}'),1500)`;
    const guarded = source.replace(
      entry,
      (load) => `${load.slice(0, -1)}.catch(()=>${retry});`,
    );
    return html.replace(
      script,
      () =>
        `<script type="module" async="" onerror="${retry}">${guarded}</script>`,
    );
  };
};
