/**
 * Run bun run prerender against a production build served by wrangler dev.
 * Keep the Pages export separate from the authenticated Worker's assets.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import Beasties, { type Options } from 'beasties';
import { marketingOrigin, marketingPaths } from '../app/lib/marketing';
import { publicStartup } from './public-startup';
import { buildPublicStyles, interFaces } from './public-styles';
import { renderResourceCards } from './resource-cards';

// Never fetch live Pages HTML (already processed) or Vite's HMR client.
const source = 'http://localhost:8787';
const output = 'build/landing-pages';
const criticalCssOptions = {
  path: 'build/client',
  preload: 'media',
  fonts: false,
  logLevel: 'warn',
} satisfies Options;
// Beasties misses these Tailwind selectors for button padding and icons.
const buttonRules = [/:has\(>svg\)/, /&_svg/];
const homepageCss = new Beasties({
  ...criticalCssOptions,
  // Keep the badge icon, overlapping avatars and demo fields in place.
  allowRules: [...buttonRules, /&\\>svg/, /\.-space-x-2>/, /\.space-y-2\\\.5>/],
});
const contentCss = new Beasties({
  ...criticalCssOptions,
  allowRules: [
    ...buttonRules,
    /\.space-y-(?:2|3|4|5|12)>/,
    /\.divide-y>/,
    /&_(?:a|code|h2|p_a|li|ul|ol|pre|p_code|strong|blockquote)\\\]/,
  ],
});

// Firefox can skip the local face while Inter loads.
const guideFontFamily =
  'font-family:Inter,InterFallback,Geneva,Verdana,"DejaVu Sans",var(--font-sans)';

// At 107.4%, the local fonts match this guide's desktop line breaks.
// Divide Inter's ascent (1984) and descent (494) by 2048 units/em and 1.074.
// Keep headings on their existing fallback to avoid shifts in WebKit.
const troubleshootingFallback = [
  '@font-face{font-family:InterFallback;src:local(Arial),local("Liberation Sans");',
  'size-adjust:107.4%;ascent-override:90.2%;descent-override:22.46%;line-gap-override:0%}',
  // The text column reaches 42rem at 64rem. The sidebar keeps resizing
  // until the container reaches max-w-6xl (72rem).
  `@media(min-width:64rem){article section p{${guideFontFamily}}}`,
  `@media(min-width:72rem){article aside nav{${guideFontFamily}}}`,
].join('');

// Keep mailto links usable without Cloudflare's email decoder or JavaScript.
const emailLinks = new HTMLRewriter().on('a[href^="mailto:"]', {
  element: (link) => {
    link.before('<!--email_off-->', { html: true });
    link.after('<!--/email_off-->', { html: true });
  },
});

// Whitespace between injected head tags creates an extra text node that
// makes React abandon hydration. Keep both hints adjacent.
const hints = [
  '<link rel="preconnect" href="https://images.keepfre.sh">',
  '<link rel="dns-prefetch" href="https://images.keepfre.sh">',
].join('');

const optimise = async (html: string, path: string) => {
  const isHomepage = path === '/';
  const beasties = isHomepage ? homepageCss : contentCss;
  const fallback =
    path === '/guides/app-using-old-prompt' ? troubleshootingFallback : '';
  // Include the dark palette when extracting CSS. Copy back only the head,
  // so remix-themes sees the original class and React gets its exact SSR body.
  const processed = await beasties.process(
    html.replace(/<html[^>]*>/, '<html lang="en" class="dark">'),
  );
  const head = processed.match(/<head>.*?<\/head>/s)?.[0] ?? '';
  assert(head.includes('<style>'), 'Missing critical CSS. Rebuild the app.');

  const optimisedHead = head
    .replace('<link ', `${hints}<link `)
    .replace('</style>', `${fallback}</style>`)
    // Defer secondary chunks until hydration.
    .replace(
      /<link rel="modulepreload" href="\/assets\/([^"]+)"[^>]*>/g,
      (tag, name) =>
        /^(entry\.client|jsx-runtime|root-|landing-|demo-|marketing-|guides-|chunk-)/.test(
          name,
        ) ||
        (isHomepage && /^(framework|react-dom|navigation|tabs)-/.test(name))
          ? tag
          : '',
    );

  // Static Pages has no React Router /__manifest endpoint. Links between
  // public pages navigate to their own documents.
  const page = html
    .replace(/<head>.*?<\/head>/s, () => optimisedHead)
    .replace(
      /"routeDiscovery":\{"mode":"lazy"[^}]*\}/,
      '"routeDiscovery":{"mode":"initial"}',
    )
    .replace(/ data-discover="true"/g, '');
  return emailLinks.transform(new Response(page)).text();
};

const render = async (path: string) => {
  const response = await fetch(source + path, {
    headers: { 'User-Agent': 'Prerender-Bot/1.0', Accept: 'text/html' },
    redirect: 'error',
  });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  const html = await response.text();
  assert(!html.includes('/@vite/client'), 'Build the app and run wrangler dev');
  assert(
    html.includes(`rel="canonical" href="${marketingOrigin}${path}"`),
    `Missing or incorrect canonical for ${path}`,
  );
  assert(
    !html.includes('<!--$?-->'),
    `${path} requires JavaScript to reveal streamed content`,
  );

  // Pages serves /contact.html at /contact and /contact/index.html at /contact/.
  const filename = path === '/' ? '/index.html' : `${path}.html`;
  await mkdir(dirname(output + filename), { recursive: true });
  const page = await optimise(html, path);
  await writeFile(output + filename, page);
  console.log(`Rendered ${path}`);
  return { path, filename, html: page };
};

const fingerprint = (source: string) =>
  createHash('sha256').update(source).digest('hex').slice(0, 10);

// React Router embeds a partial manifest in each page and publishes a complete
// one in assets. Both must refer to the same stylesheet when React hydrates.
const publicAssets = async (pages: Awaited<ReturnType<typeof render>>[]) => {
  const font = JSON.parse(
    execFileSync('uv', ['run', '--script', 'scripts/subset-inter.py', output], {
      encoding: 'utf8',
    }),
  );
  const css = await buildPublicStyles(
    pages.map(({ html }) => html),
    font,
  );
  const cssUrl = `/assets/root-${fingerprint(css)}.css`;
  await writeFile(output + cssUrl, css, { flag: 'wx' });

  const manifestUrl = pages[0].html.match(/\/assets\/manifest-[\w-]+\.js/)?.[0];
  assert(manifestUrl, 'Missing React Router manifest URL');
  const original = await readFile(output + manifestUrl, 'utf8');
  const payload = original.match(
    /^window\.__reactRouterManifest\s*=\s*(\{.*\});\s*$/s,
  )?.[1];
  assert(payload, 'Unexpected React Router manifest format');
  const { entry, routes, version } = JSON.parse(payload);
  const [rootCss] = routes.root.css;
  assert.match(rootCss, /^\/assets\/root-[\w-]+\.css$/);
  routes.root.css[0] = cssUrl;

  // Match React Router's fingerprint inputs, excluding its self-referential
  // URL and version. Never overwrite a file that may already be cached.
  const publicVersion = fingerprint(JSON.stringify({ entry, routes }));
  const publicUrl = `/assets/manifest-${publicVersion}.js`;
  const updateReferences = (source: string) => {
    assert(
      source.includes(rootCss) && source.includes(manifestUrl),
      'Mismatched client build',
    );
    return source
      .replaceAll(rootCss, cssUrl)
      .replaceAll(manifestUrl, publicUrl)
      .replaceAll(`"${version}"`, `"${publicVersion}"`);
  };
  await writeFile(output + publicUrl, updateReferences(original), {
    flag: 'wx',
  });

  const guardStartup = await publicStartup(output);
  for (const { path, filename, html } of pages) {
    // Beasties cannot resolve Inter through Tailwind's font variable.
    const faces = interFaces(font, path === '/' ? 'optional' : 'swap');
    await writeFile(
      output + filename,
      await guardStartup(
        updateReferences(html).replace('<style>', `<style>${faces}`),
      ),
    );
  }
};

// Do not publish old HTML, stale asset hashes or any local Wrangler state.
await rm(output, { recursive: true, force: true });
for (const name of [
  'assets',
  'fonts',
  'guides',
  'video',
  'studies',
  'site.webmanifest',
]) {
  await cp(`build/client/${name}`, `${output}/${name}`, { recursive: true });
}
for (const name of ['_headers', 'favicon.ico', '404.html']) {
  await cp(`landing-pages/${name}`, `${output}/${name}`);
}

// Verification belongs to the marketing host only. Never copy it to the app.
const indexNowKey = process.env.INDEXNOW_KEY;
if (indexNowKey) {
  assert(/^[a-f0-9]{32}$/.test(indexNowKey), 'Invalid IndexNow key');
  await writeFile(`${output}/${indexNowKey}.txt`, indexNowKey);
}

const pages = [];
for (const path of marketingPaths) pages.push(await render(path));
await publicAssets(pages);
await renderResourceCards(source, output);

const urls = marketingPaths.map(
  (path) => `  <url><loc>${marketingOrigin}${path}</loc></url>`,
);
await writeFile(
  `${output}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
);
await writeFile(
  `${output}/robots.txt`,
  `User-agent: *
Allow: /

Sitemap: ${marketingOrigin}/sitemap.xml
`,
);
console.log(`Pages export ready at ${output}`);
