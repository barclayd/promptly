/**
 * Test the exported Pages site, including redirects and hydration that the
 * React Router dev server cannot exercise. Run after bun run prerender.
 *
 * bunx wrangler@4.131.1 pages dev "$PWD/build/landing-pages" --cwd "$(mktemp -d)" --port 8788 --inspector-port 9233
 * bun run scripts/check-landing.ts
 */
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { chromium, expect, type Page } from '@playwright/test';
import {
  brandPreview,
  guidePaths,
  isResourcePath,
  marketingOrigin,
  marketingPaths,
  resourcePreview,
} from '../app/lib/marketing';

const preview = 'http://localhost:8788';
const publicFont = /\/fonts\/inter-public-[a-f0-9]+\.woff2$/;
const fullFont = '/fonts/inter-latin.woff2';
const emailSubjects = new Map([
  ['/contact', ['sales enquiry', 'support']],
  ['/security', ['security report']],
  ['/privacy', ['privacy enquiry']],
]);

// Resolve the current build's fingerprints so stale URLs fail the check too.
const output = 'build/landing-pages';
const assets = await readdir(`${output}/assets`);
const asset = (pattern: RegExp) => {
  const name = assets.find((name) => pattern.test(name));
  assert(name, `Missing exported asset matching ${pattern}`);
  return `/assets/${name}`;
};
const stylesheet = asset(/^root-[a-f0-9]{10}\.css$/);
const homepageHints = [
  asset(/^(framework|react-dom)-.+\.js$/),
  asset(/^navigation-.+\.js$/),
  asset(/^tabs-.+\.js$/),
].sort();
const appCss = (await readdir('build/client/assets')).find((name) =>
  /^root-.+\.css$/.test(name),
);
assert(appCss, 'Missing app stylesheet');
const subset = (await readdir(`${output}/fonts`))
  .map((name) => `/fonts/${name}`)
  .find((url) => publicFont.test(url));
assert(subset, 'Missing fingerprinted public Inter font');
for (const [small, full] of [
  [stylesheet, `build/client/assets/${appCss}`],
  [subset, output + fullFont],
]) {
  assert(
    (await stat(output + small)).size < (await stat(full)).size,
    `${small} should be smaller than ${full}`,
  );
}

const checkModuleHints = async (page: Page, path: string) => {
  const hints = await page
    .locator('link[rel=modulepreload]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
  const additional = hints.filter(
    (href) =>
      !/^\/assets\/(entry\.client|jsx-runtime|root|landing|demo|marketing|guides|chunk)-/.test(
        href,
      ),
  );
  assert.deepEqual(additional.sort(), path === '/' ? homepageHints : [], path);
};

// Toggle the already loaded sheet to isolate the inline CSS without racing
// hydration, network requests or font downloads.
const checkInitialLayout = async (page: Page, path: string) => {
  const [initial, complete] = await page.evaluate(async (homepage) => {
    const sheets = Array.from(document.styleSheets).filter(
      (sheet) =>
        sheet.href &&
        !sheet.disabled &&
        matchMedia(sheet.media.mediaText || 'all').matches,
    );
    if (!sheets.length) throw new Error('Missing full stylesheet');
    const selector = homepage
      ? 'main > section:first-child :is(h1, [data-slot=badge], img, a, a svg, button)'
      : 'main, main :is(header, h1, h2, p, li, pre, figure, img, aside, a, ul)';
    const freeze = document.createElement('style');
    if (homepage) {
      // Measure the SSR hero without interpolating between button sizes.
      freeze.textContent =
        'main > section:first-child * { animation: none !important; transition: none !important }';
      document.head.append(freeze);
    }
    const measure = async (disabled: boolean) => {
      for (const sheet of sheets) sheet.disabled = disabled;
      if (!(await document.fonts.load('16px Inter')).length)
        throw new Error('Missing Inter');
      await document.fonts.ready;
      return Array.from(document.querySelectorAll(selector), (element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [element.tagName, ...[x, y, width, height].map(Math.round)];
      });
    };
    const positions = [await measure(true), await measure(false)];
    freeze.remove();
    return positions;
  }, path === '/');
  assert(initial.length, `Missing layout targets at ${path}`);
  assert.deepEqual(initial, complete, `Initial CSS shifts content at ${path}`);
};

// Keep the full CSS active and delay only Inter, isolating the font swap.
const checkGuideFontSwap = async (desktop: Page) => {
  const gate = Promise.withResolvers<void>();
  await desktop.route(publicFont, async (route) => {
    await gate.promise;
    await route.fallback();
  });
  const top = (selector: string) =>
    desktop
      .locator(selector)
      .first()
      .evaluate((el) => el.getBoundingClientRect().top);
  const positions = () =>
    Promise.all([top('#read-the-version + div pre'), top('article aside > p')]);
  let before: [number, number];
  try {
    await Promise.all([
      desktop.waitForRequest(publicFont),
      desktop.goto('/guides/app-using-old-prompt', {
        waitUntil: 'domcontentloaded',
      }),
    ]);
    await expect(
      desktop.locator('link[rel=stylesheet]').first(),
    ).toHaveAttribute('media', 'all');
    // Let the browser paint its chosen fallback before releasing Inter.
    await desktop.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    before = await positions();
  } finally {
    gate.resolve();
  }
  await desktop.waitForLoadState('load');
  await desktop.evaluate(async () => {
    await document.fonts.ready;
    if (
      !Array.from(document.fonts).some(
        (face) => face.family === 'Inter' && face.status === 'loaded',
      )
    )
      throw new Error('Inter did not load');
  });
  const after = await positions();
  for (const [index, label] of ['first code example', 'byline'].entries()) {
    assert(
      Math.abs(after[index] - before[index]) <= 1,
      `Inter moved the ${label} from ${before[index]}px to ${after[index]}px`,
    );
  }
};

const get = async (path: string, status = 200) => {
  const response = await fetch(preview + path, { redirect: 'manual' });
  assert.equal(response.status, status, path);
  return response;
};

const robots = await get('/robots.txt');
assert.match(robots.headers.get('content-type') ?? '', /^text\/plain/);
assert(
  (await robots.text()).includes(`Sitemap: ${marketingOrigin}/sitemap.xml`),
);
const sitemap = await get('/sitemap.xml');
assert.match(sitemap.headers.get('content-type') ?? '', /^application\/xml/);
const xml = await sitemap.text();
assert.deepEqual(
  [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]),
  marketingPaths.map((path) => marketingOrigin + path),
);
const missing = await get('/guides/does-not-exist', 404);
assert.match(await missing.text(), /Page not found/);

const browser = await chromium.launch();
try {
  const staticPage = await browser.newPage({
    baseURL: preview,
    javaScriptEnabled: false,
  });
  const mobile = await browser.newPage({
    baseURL: preview,
    viewport: { width: 390, height: 844 },
  });
  const desktop = await browser.newPage({
    baseURL: preview,
    viewport: { width: 1350, height: 940 },
  });
  // Keep the check independent of third-party image and video CDNs.
  for (const page of [staticPage, mobile, desktop]) {
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === preview
        ? route.continue()
        : route.abort(),
    );
  }
  await checkGuideFontSwap(desktop);
  await desktop.close();

  // Exercise a missing nested import and a failed dynamic entry separately.
  // Keep the retry pending until the visitor opens the native details element.
  for (const script of ['navigation', 'entry.client']) {
    const page = await browser.newPage({
      baseURL: preview,
      viewport: { width: 390, height: 844 },
    });
    let documents = 0;
    let attempts = 0;
    const errors: string[] = [];
    const resume = Promise.withResolvers<void>();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== preview) return route.abort();
      if (request.isNavigationRequest()) documents++;
      if (url.pathname.startsWith(`/assets/${script}-`))
        return route.fulfill({ status: 404, body: 'Missing module' });
      if (url.pathname.startsWith('/assets/retry/start-')) {
        attempts++;
        await resume.promise;
      }
      return route.continue();
    });
    const url = '/guides?source=test#preferences';
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.getByText('Analytics preferences', { exact: true }).click();
      const consent = page.locator('footer details input');
      await expect(consent).toBeDisabled();
      resume.resolve();
      await expect(consent).toBeEnabled({ timeout: 15000 });
      await expect(consent).toBeVisible();
      await expect(consent).not.toBeChecked();
      assert.equal(page.url(), preview + url);
      assert.equal(documents, 1);
      assert.equal(attempts, 1);
      await page.getByRole('button', { name: 'Open menu' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      assert.deepEqual(errors, []);
      console.log(`Recovered missing ${script} without reloading`);
    } finally {
      resume.resolve();
      await page.close();
    }
  }

  const errors: string[] = [];
  const titles = new Set<string>();
  const targets = new Set<string>();
  const links = new Set<string>();
  // Routing disables the browser cache. Each full navigation should request
  // the same public stylesheet and font once, including during hydration.
  const requests: string[] = [];
  mobile.on('request', (request) => {
    if (request.url().startsWith(`${preview}/assets/retry/`))
      errors.push(`Unexpected startup retry: ${request.url()}`);
    if (['stylesheet', 'font'].includes(request.resourceType()))
      requests.push(new URL(request.url()).pathname);
  });
  mobile.on('requestfailed', (request) => {
    if (
      request.resourceType() === 'script' &&
      request.url().startsWith(preview)
    )
      errors.push(`${request.failure()?.errorText} ${request.url()}`);
  });
  mobile.on('pageerror', (error) => errors.push(error.message));
  mobile.on('response', (response) => {
    if (response.url().startsWith(preview) && response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });

  for (const path of marketingPaths) {
    const filename = path === '/' ? '/index.html' : `${path}.html`;
    const redirect = await get(filename, 308);
    assert.equal(redirect.headers.get('location'), path, filename);
    const response = await staticPage.goto(path);
    assert(response, path);
    assert.equal(response.status(), 200, path);
    assert.equal(staticPage.url(), preview + path);
    await checkModuleHints(staticPage, path);
    const mailto = emailSubjects
      .get(path)
      ?.map(
        (subject) =>
          `mailto:enquiries@danbarclay.dev?subject=${encodeURIComponent(`Promptly ${subject}`)}`,
      );
    if (mailto) {
      assert.doesNotMatch(
        response.headers()['cache-control'] ?? '',
        /\bno-transform\b/i,
        path,
      );
      // Cloudflare can strip the guards in transit. Inspect the export itself.
      const html = await readFile(output + filename, 'utf8');
      const guarded = html.matchAll(
        /<!--email_off-->\s*<a\b[^>]*href="(mailto:[^"]+)"[^>]*>.*?<\/a>\s*<!--\/email_off-->/gs,
      );
      assert.deepEqual(
        Array.from(guarded, (match) => match[1]),
        mailto,
        path,
      );
    }
    await expect(staticPage.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      marketingOrigin + path,
    );
    await expect(staticPage.locator('meta[name=description]')).toHaveAttribute(
      'content',
      /\S/,
    );
    await expect(
      staticPage.locator('meta[name=robots][content*=noindex]'),
    ).toHaveCount(0);
    await expect(staticPage.locator('h1')).toBeVisible();
    const title = await staticPage.title();
    assert(
      title && !titles.has(title),
      `Missing or duplicate title at ${path}`,
    );
    titles.add(title);

    await expect(staticPage.locator('meta[name=robots]')).toHaveAttribute(
      'content',
      'max-image-preview:large',
    );
    if (path === '/demo') {
      const [video, trail] = JSON.parse(
        await staticPage
          .locator('script[type="application/ld+json"]')
          .innerText(),
      )['@graph'];
      assert.equal(video['@type'], 'VideoObject');
      assert.equal(video.url, marketingOrigin + path);
      assert.equal(video.name, await staticPage.locator('h1').innerText());
      assert.equal(video.duration, 'PT60S');
      assert.equal(trail.itemListElement.at(-1).item, video.url);
      const player = staticPage.locator('main video[controls]');
      await expect(player).toBeVisible();
      await expect(player).toHaveAttribute('poster', video.thumbnailUrl);
      await expect(
        staticPage.locator('meta[property="og:image"]'),
      ).toHaveAttribute('content', video.thumbnailUrl);
      await expect(player.locator('source').last()).toHaveAttribute(
        'src',
        video.contentUrl,
      );
      const captions = await player
        .locator('track[kind=captions][srclang=en]')
        .getAttribute('src');
      assert(captions);
      const track = await get(captions);
      assert.match(track.headers.get('content-type') ?? '', /^text\/vtt/);
      const vtt = await track.text();
      assert.match(vtt, /^WEBVTT/);
      assert(vtt.includes('--> 00:01:00.000'));
      const transcript = await staticPage.locator('#transcript').innerText();
      for (const paragraph of video.transcript.split('\n'))
        assert(transcript.includes(paragraph));
      const chapterLinks = staticPage
        .getByRole('navigation', { name: 'Video chapters' })
        .getByRole('link');
      await expect(chapterLinks).toHaveCount(video.hasPart.length);
      let end = 0;
      for (const [index, clip] of video.hasPart.entries()) {
        assert.equal(clip['@type'], 'Clip');
        assert.equal(clip.startOffset, end);
        assert(clip.endOffset > clip.startOffset);
        end = clip.endOffset;
        const href = `${path}?t=${clip.startOffset}`;
        assert.equal(clip.url, marketingOrigin + href);
        await expect(chapterLinks.nth(index)).toHaveAttribute('href', href);
        await expect(chapterLinks.nth(index)).toContainText(clip.name);
      }
      assert.equal(end, 60);
    } else if (isResourcePath(path) || !path.startsWith('/guides/')) {
      const social = isResourcePath(path)
        ? resourcePreview(path)
        : brandPreview;
      await expect(
        staticPage.locator('meta[property="og:image"]'),
      ).toHaveAttribute('content', marketingOrigin + social);
      const png = await readFile(output + social);
      assert.deepEqual(
        [png.readUInt32BE(16), png.readUInt32BE(20)],
        [1200, 630],
      );
    }
    if (/^\/(tools|compare|guides)\//.test(path)) {
      const graph = JSON.parse(
        await staticPage
          .locator('script[type="application/ld+json"]')
          .innerText(),
      )['@graph'];
      const [entry, trail] = graph;
      assert.equal(trail['@type'], 'BreadcrumbList', path);
      assert.equal(trail.itemListElement.at(-1).item, marketingOrigin + path);
      assert.equal(
        entry.image,
        await staticPage
          .locator('meta[property="og:image"]')
          .getAttribute('content'),
      );
    }
    if (path === '/tools/prompt-diff') {
      await expect(
        staticPage.getByLabel('Original', { exact: true }),
      ).toBeDisabled();
      await expect(staticPage.getByText('Swap drafts')).toBeDisabled();
    }
    targets.add(path);
    const ids = await staticPage
      .locator('[id]')
      .evaluateAll((items) => items.map((el) => el.id));
    for (const id of ids) targets.add(`${path}#${id}`);
    const hrefs = await staticPage.evaluate(() =>
      Array.from(document.links, (link) => link.href),
    );
    for (const href of hrefs) {
      const url = new URL(href);
      if ([preview, marketingOrigin].includes(url.origin))
        links.add(url.pathname + url.hash);
    }

    if (path === '/') {
      await checkInitialLayout(staticPage, path);
      const reel = staticPage.locator('#demo video');
      await expect(reel).toHaveAttribute('loading', 'lazy');
      await expect(reel).toHaveAttribute('preload', 'none');
      await expect(reel).toHaveAttribute('poster', /\S/);
      for (const id of [
        'pain-points-heading',
        'features',
        'demo',
        'features-heading',
        'developers',
        'audience-heading',
        'cost-heading',
        'pricing',
        'faq',
      ]) {
        await expect(staticPage.locator(`#${id}`)).toBeVisible();
      }
      const customers = staticPage.getByRole('region', {
        name: 'Social proof and testimonials',
      });
      await expect(customers.locator('blockquote')).toHaveCount(3);
      await expect(customers.getByText('99.9%')).toBeVisible();
      const firstFaq = staticPage.locator('#faq details').first();
      await expect(firstFaq.locator('p')).toBeHidden();
      await firstFaq.locator('summary').click();
      await expect(firstFaq.locator('p')).toBeVisible();
      JSON.parse(
        await staticPage
          .locator('script[type="application/ld+json"]')
          .innerText(),
      );
    }

    if (path.startsWith('/guides')) {
      const graph = JSON.parse(
        await staticPage
          .locator('script[type="application/ld+json"]')
          .innerText(),
      )['@graph'];
      const [page, crumbs] = graph;
      assert.equal(page.url, marketingOrigin + path);
      assert.equal(crumbs['@type'], 'BreadcrumbList');
      assert.equal(crumbs.itemListElement.at(-1).item, page.url);
      if (path === '/guides') {
        assert.equal(page['@type'], 'CollectionPage');
        assert.equal(page.mainEntity.itemListElement.length, guidePaths.length);
        for (const href of guidePaths) {
          await expect(
            staticPage.locator(`main a[href="${href}"]`),
          ).toBeVisible();
        }
      } else {
        const article = staticPage.locator('article');
        assert.equal(page['@type'], 'Article');
        assert.equal(page.headline, await article.locator('h1').innerText());
        await expect(article.locator('time')).toHaveAttribute(
          'datetime',
          page.datePublished,
        );
        await expect(
          article.locator('header a[href="/#example"]'),
        ).toBeVisible();
        assert((await article.locator('section a:has(h3)').count()) >= 2);
        const screenshot = article.locator('figure img');
        await expect(screenshot).toHaveAttribute('alt', /\S/);
        const src = await screenshot.getAttribute('src');
        assert(src);
        assert.equal(page.image, marketingOrigin + src);
        assert.match(
          (await get(src)).headers.get('content-type') ?? '',
          /^image\/webp/,
        );
        targets.add(src);
      }
    }

    // Trigger the menu to verify that the exported scripts actually hydrate.
    requests.length = 0;
    await mobile.goto(path);
    await expect(mobile).toHaveTitle(title);
    await expect(mobile.locator('footer details input')).toBeEnabled();
    if (path !== '/') await checkInitialLayout(mobile, path);
    if (path === '/demo') {
      // The CDN is blocked above. A failed video still leads to the transcript.
      await expect(
        mobile.getByRole('link', { name: 'Read the visual transcript' }),
      ).toHaveAttribute('href', '#transcript');
      await mobile.getByRole('link', { name: /Publish and compare/ }).click();
      await expect(mobile).toHaveURL(`${preview}/demo?t=32`);
      assert(
        await mobile.evaluate(
          () => document.body.scrollWidth <= window.innerWidth,
        ),
        path,
      );
    }
    if (path === '/') {
      for (const page of [staticPage, mobile]) {
        const example = page.locator('#example');
        await expect(example).toBeHidden();
        await page.getByText('Try a prompt CMS example').click();
        // Bring the whole comparison into view. Scrolling just the label
        // can leave both replies below the viewport on shorter screens.
        await example.locator('fieldset').scrollIntoViewIfNeeded();
        await expect(
          example.getByText('Sample reply · v1.0.0'),
        ).toBeInViewport();
        const after = example
          .locator('label')
          .filter({ hasText: 'After publishing' });
        await after.click();
        await expect(
          example.getByText('Sample reply · v1.1.0'),
        ).toBeInViewport();
        await expect(after).toBeInViewport();
        await page.getByText('Try a prompt CMS example').click();
        await expect(example).toBeHidden();
        await page.goto('/#example');
        await expect(example).toBeInViewport();
      }
    }
    if (path.startsWith('/guides/')) {
      const screenshot = mobile.locator('figure img');
      await screenshot.scrollIntoViewIfNeeded();
      await screenshot.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        if (
          img.naturalWidth !== Number(img.getAttribute('width')) ||
          img.naturalHeight !== Number(img.getAttribute('height'))
        ) {
          throw new Error(`Incorrect screenshot dimensions for ${img.src}`);
        }
      });
      assert(
        await mobile.evaluate(
          () => document.body.scrollWidth <= window.innerWidth,
        ),
        path,
      );
    }
    if (path === '/tools/prompt-diff') {
      await mobile.getByLabel('Original', { exact: true }).fill('First edit');
      await mobile.getByText('Swap drafts').click();
      await expect(mobile.getByLabel('Revision', { exact: true })).toHaveValue(
        'First edit',
      );
    }
    await mobile.getByRole('button', { name: 'Open menu' }).click();
    await expect(
      mobile.getByRole('dialog', { name: 'Mobile navigation menu' }),
    ).toBeVisible();
    await mobile.evaluate(async () => {
      await document.fonts.ready;
    });
    assert.deepEqual(
      requests.sort(),
      [stylesheet, subset],
      `Unexpected CSS or font requests on ${path}`,
    );
    for (const page of [staticPage, mobile]) {
      await expect(page.locator('link[rel=preload][as=font]')).toHaveCount(0);
      const inline = (await page.locator('head style').allTextContents()).join(
        '',
      );
      assert(
        inline.includes(subset),
        `Missing public Inter in the inline CSS on ${path}`,
      );
      assert.match(
        inline,
        /@font-face\s*\{[^}]*font-family:\s*Inter\b[^}]*\/fonts\/inter-latin\.woff2/,
      );
      if (mailto) {
        const addresses = page.locator('a[href^="mailto:"]');
        await expect(addresses).toHaveCount(mailto.length);
        for (const [index, href] of mailto.entries()) {
          await expect(addresses.nth(index)).toHaveAttribute('href', href);
          await expect(addresses.nth(index)).toBeVisible();
        }
      }
      await expect(
        page.getByRole('region', {
          name: /^Notifications/,
          includeHidden: true,
        }),
      ).toHaveCount(0);
    }
    assert.deepEqual(
      errors,
      [],
      `Hydration or asset errors on ${path}: ${errors.join(', ')}`,
    );
    console.log(`Checked ${path}`);
  }
  // The public subset changes with the copy. Pick a glyph from its fallback.
  const styles = await mobile.locator('head style').allTextContents();
  const fallback = styles
    .join('')
    .match(/@font-face\s*\{[^}]*\}/g)
    ?.find((face) => face.includes(fullFont));
  const codePoint = fallback?.match(/U\+([0-9a-f]+)/i)?.[1];
  assert(codePoint, 'Missing Inter fallback range');
  requests.length = 0;
  const loaded = await mobile.evaluate(
    async (glyph) => (await document.fonts.load('16px Inter', glyph)).length,
    String.fromCodePoint(Number.parseInt(codePoint, 16)),
  );
  assert(loaded, 'Missing Inter fallback glyph');
  assert.deepEqual(requests, [fullFont]);

  for (const link of links) {
    if (
      /^\/studies\/support-2026-12\/[\w.-]+\.(?:txt|swift|json|csv|jsonl|py)$/.test(
        link,
      )
    ) {
      assert((await stat(output + link)).isFile(), link);
      await get(link);
      continue;
    }
    assert(targets.has(link), `Broken internal link: ${link}`);
  }
} finally {
  await browser.close();
}
