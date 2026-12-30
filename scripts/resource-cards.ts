import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import {
  brandPreview,
  resourcePaths,
  resourcePreview,
} from '../app/lib/marketing';

// Render share images during the static export so social crawlers need no JS.
// All typography, page titles and component previews come from the local build.
export const renderResourceCards = async (source: string, output: string) => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
    });
    await page.route('**/*', (route) =>
      route.request().url().startsWith(`${source}/`) &&
      route.request().resourceType() !== 'script'
        ? route.continue()
        : route.abort(),
    );
    const logo = (await readFile('landing-pages/favicon.ico')).toString(
      'base64',
    );
    for (const path of ['/', ...resourcePaths] as const) {
      await page.goto(source + path);
      await page.addStyleTag({
        content: `
        html,body { width:1200px;height:630px;overflow:hidden;background:#0a0a0a;color:white;font-family:Inter,sans-serif; }
        body {background-image:radial-gradient(#333 1px,transparent 1px);background-size:19px 19px}
        #card {position:absolute;inset:0;display:grid;grid-template-columns:55% 45%;align-items:center;background:linear-gradient(90deg,#0a0a0a 32%,transparent);}
        #cover {padding:64px 36px 64px 70px;height:100%;display:flex;flex-direction:column;justify-content:space-between}
        #cover strong {font-size:35px;letter-spacing:-1.6px;display:flex;gap:14px;align-items:center}
        #cover img {width:46px;height:46px}
        #cover h1 {font-size:68px;font-weight:590;line-height:1.04;letter-spacing:-3px;text-wrap:balance;}
        #cover small {color:#aeaeae;font-size:23px;font-weight:480;}
        #demo {border:1px solid #414141;border-radius:20px;overflow:hidden;background:#161616;box-shadow:0 30px 80px #0009;transform:rotate(-4deg) translateX(5px);width:530px;height:472px;padding:0 32px 32px;}
        #demo:before {content:'●   ●   ●';display:block;color:#646464;letter-spacing:1px;padding:12px 0;font-size:16px;margin-bottom:20px;border-bottom:1px solid #333}
        #demo>div,#demo article>div,#demo section:has(>a.group) {grid-template-columns:1fr!important}
        #demo>div>div {grid-template-columns:1fr!important}
        #demo .rounded-xl {background:#1a1a1a}
        #demo:after {content:'';position:absolute;inset:80% 0 0;background:linear-gradient(transparent,#161616);}
        #card.home {grid-template-columns:54% 46%;background:radial-gradient(ellipse at 75% 45%,#542cbc44,transparent 60%),linear-gradient(90deg,#09090b 28%,transparent);}
        .home #cover h1 {font-size:64px;line-height:1.12;}
        .home #cover h1>span {display:block;width:fit-content;}
        #editor {width:386px;transform:translateX(32px) rotate(-4deg) scale(1.29);}
      `,
      });
      await page.evaluate(
        async ({ path, logo }) => {
          const heading = document.querySelector('main h1');
          const body =
            path === '/'
              ? document.querySelector('#developers .shadow-2xl')
              : heading?.closest('header')?.nextElementSibling
                  ?.firstElementChild;
          if (!heading || !body)
            throw new Error(`No resource preview for ${path}`);
          document.documentElement.classList.add('dark');
          document.body.innerHTML =
            '<div id="card"><div id="cover"><strong><img alt="">Promptly</strong><h1></h1><small></small></div><div id="demo"></div></div>';
          const img = document.querySelector('img') as HTMLImageElement;
          img.src = `data:image/x-icon;base64,${logo}`;
          const h1 = document.querySelector('h1') as HTMLHeadingElement;
          const label = document.querySelector('small') as HTMLElement;
          label.textContent = `promptlycms.com/${path.split('/')[1]}`;
          if (path === '/') {
            h1.replaceWith(heading);
            document.querySelector('#card')?.classList.add('home');
            const editor = document.querySelector('#demo') as HTMLElement;
            editor.id = 'editor';
            editor.append(body);
            label.textContent = 'promptlycms.com';
            await Promise.all([img.decode(), document.fonts.ready]);
            return;
          }
          h1.textContent = heading.textContent;
          // Lead with the output a visitor gets, rather than a form.
          const result =
            body.querySelector('output')?.parentElement ??
            body.querySelector('ins, pre')?.closest('section') ??
            (path === '/tools/model-cost-comparison'
              ? body.querySelector('section:nth-of-type(2)')
              : null);
          document.querySelector('#demo')?.append(result ?? body);
          await Promise.all([img.decode(), document.fonts.ready]);
          for (
            let size = 68;
            size > 46 &&
            (h1.offsetHeight > 295 || h1.scrollWidth > h1.offsetWidth);
            size -= 2
          )
            h1.style.fontSize = `${size - 2}px`;
        },
        { path, logo },
      );
      await page.screenshot({
        path: output + (path === '/' ? brandPreview : resourcePreview(path)),
      });
    }
  } finally {
    await browser.close();
  }
};
