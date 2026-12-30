// Submit a reviewed set of changed public HTML paths only after deployment.
// Never forward user requests or submit the whole sitemap on every release.
import assert from 'node:assert/strict';
import { isMarketingPath } from '../app/lib/marketing';

const [host, ...args] = Bun.argv.slice(2);
assert(host === 'promptlycms.com' || host === 'docs.promptlycms.com');
const docs = host === 'docs.promptlycms.com';
const submit = args[0] === '--submit';
const paths = [...new Set(submit ? args.slice(1) : args)];
assert(paths.length && paths.length <= 100, 'Choose 1–100 updated paths');
const origin = `https://${host}`;
for (const path of paths) {
  assert(
    docs ? /^\/(?:[a-z0-9-]+\/)*$/.test(path) : isMarketingPath(path),
    'Expected a public path with no query or fragment',
  );
}
const get = async (url: string) => {
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, 200);
  assert(!response.headers.get('x-robots-tag')?.includes('noindex'));
  return response.text();
};
const sitemap = await get(origin + (docs ? '/sitemap-0.xml' : '/sitemap.xml'));
const urlList = paths.map((path) => origin + path);
for (const url of urlList) {
  assert(sitemap.includes(`<loc>${url}</loc>`), 'Not in the live sitemap');
  const html = await get(url);
  let canonical = '';
  let excluded = false;
  new HTMLRewriter()
    .on('link[rel=canonical]', {
      element: (element) => {
        canonical = element.getAttribute('href') ?? '';
      },
    })
    .on('meta[name=robots]', {
      element: (element) => {
        if (/noindex|none/i.test(element.getAttribute('content') ?? ''))
          excluded = true;
      },
    })
    .transform(html);
  assert(canonical === url && !excluded, 'Check live canonical and robots');
  console.log(url);
}
if (submit) {
  const key = process.env.INDEXNOW_KEY;
  assert(key && /^[a-f0-9]{32}$/.test(key), 'Supply the host verification key');
  const keyLocation = `${origin}/${key}.txt`;
  assert((await get(keyLocation)).trim() === key, 'Check live key file');
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation, urlList }),
    signal: AbortSignal.timeout(20000),
  });
  console.log('IndexNow', response.status);
  assert([200, 202].includes(response.status), 'Notification failed');
} else {
  console.log('Dry run. No URLs submitted.');
}
