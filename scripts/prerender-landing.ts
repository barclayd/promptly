/**
 * Run bun run prerender against a production build served by wrangler dev.
 * Keep the Pages export separate from the authenticated Worker's assets.
 */
import assert from 'node:assert/strict';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import Beasties, { type Options } from 'beasties';
import { marketingOrigin, marketingPaths } from '../app/lib/marketing';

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

// Beasties cannot resolve the Inter family through the Tailwind font variable.
// Keep the homepage's optional font and match app.css on the other pages.
const fontFace = (display: 'optional' | 'swap') =>
  `@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:${display};src:url("/fonts/inter-latin.woff2") format("woff2")}`;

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
    .replace('<style>', `<style>${fontFace(isHomepage ? 'optional' : 'swap')}`)
    .replace('</style>', `${fallback}</style>`)
    // Defer secondary chunks until hydration.
    .replace(
      /<link rel="modulepreload" href="\/assets\/([^"]+)"[^>]*>/g,
      (tag, name) =>
        /^(entry\.client|jsx-runtime|root-|landing-|marketing-|guides-|chunk-)/.test(
          name,
        )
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
  await writeFile(output + filename, await optimise(html, path));
  console.log(`Rendered ${path}`);
};

// Do not publish old HTML, stale asset hashes or any local Wrangler state.
await rm(output, { recursive: true, force: true });
for (const name of ['assets', 'fonts', 'guides', 'site.webmanifest']) {
  await cp(`build/client/${name}`, `${output}/${name}`, { recursive: true });
}
for (const name of ['_headers', 'favicon.ico', '404.html']) {
  await cp(`landing-pages/${name}`, `${output}/${name}`);
}

for (const path of marketingPaths) await render(path);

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
