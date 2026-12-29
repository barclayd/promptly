import {
  IconArrowRight,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import { useLocation } from 'react-router';
import { type Guide, guides } from '~/components/guides/articles';
import { FooterSection } from '~/components/landing/footer-section';
import { Navigation } from '~/components/landing/navigation';
import { Button } from '~/components/ui/button';
import {
  composerExampleUrl,
  draftingExampleUrl,
  type GuidePath,
  guidePaths,
  marketingMeta,
  marketingOrigin,
  sdkExampleUrl,
} from '~/lib/marketing';
import type { Route } from './+types/guides';

const indexTitle = 'AI prompt management guides';
const indexDescription =
  'Follow one customer support example from the first line of code to a published prompt. Learn how to edit, test and roll back prompts with your team.';
const publisher = {
  '@type': 'Organization',
  '@id': `${marketingOrigin}/#organization`,
  name: 'Promptly',
  url: `${marketingOrigin}/`,
};
const published = '2026-12-25';

export const meta = ({ location }: Route.MetaArgs) => {
  const path = location.pathname as GuidePath | '/guides';
  const guide = path === '/guides' ? undefined : guides[path];
  const title = guide?.title ?? indexTitle;
  const description = guide?.description ?? indexDescription;
  const image = guide && marketingOrigin + guide.screenshot.src;
  const url = marketingOrigin + path;
  const crumbs = [
    { name: 'Promptly', item: publisher.url },
    { name: 'Guides', item: `${marketingOrigin}/guides` },
  ];
  if (guide) crumbs.push({ name: title, item: url });
  const page = guide
    ? {
        '@type': 'Article',
        headline: title,
        image,
        author: publisher,
        publisher,
        datePublished: published,
        mainEntityOfPage: url,
      }
    : {
        '@type': 'CollectionPage',
        name: title,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: guidePaths.map((href, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: guides[href].title,
            url: marketingOrigin + href,
          })),
        },
      };

  return [
    ...marketingMeta({
      path,
      title: `${title} | Promptly`,
      description,
      image,
    }),
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          { ...page, description, url },
          {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((crumb, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              ...crumb,
            })),
          },
        ],
      },
    },
  ];
};

const GuideList = ({ paths }: { paths: readonly GuidePath[] }) => (
  <ul className="divide-y border-b">
    {paths.map((path) => (
      <li key={path}>
        <a
          className="group flex items-start justify-between gap-4 py-6 sm:gap-8 sm:py-7"
          href={path}
        >
          <div>
            <h3 className="text-balance text-xl font-semibold tracking-tight transition-colors group-hover:text-indigo-700 sm:text-2xl dark:group-hover:text-indigo-300">
              {guides[path].title}
            </h3>
            <p className="mt-2 max-w-2xl text-pretty leading-7 text-slate-600 dark:text-zinc-400">
              {guides[path].description}
            </p>
          </div>
          <IconArrowRight
            className="mt-1 size-5 shrink-0 text-indigo-600 transition-transform motion-safe:group-hover:translate-x-1 dark:text-indigo-300"
            aria-hidden
          />
        </a>
      </li>
    ))}
  </ul>
);

const GuideIndex = () => {
  const [first, ...others] = guidePaths;
  const feature = guides[first];
  const { src, width, height } = feature.screenshot;
  return (
    <>
      <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-6xl">
        {indexTitle}
      </h1>
      <p className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-slate-600 sm:text-xl dark:text-zinc-300">
        {indexDescription}
      </p>
      <a
        href={first}
        className="group my-10 grid overflow-hidden rounded-2xl border border-indigo-200/70 bg-indigo-50/70 sm:my-14 md:grid-cols-2 dark:border-indigo-300/15 dark:bg-indigo-400/10"
      >
        <div className="self-center p-6 sm:p-10">
          <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
            {feature.title}
          </h2>
          <p className="mt-4 text-pretty leading-7 text-slate-600 dark:text-zinc-300">
            {feature.description}
          </p>
          <span className="mt-6 flex items-center gap-2 font-medium text-indigo-700 dark:text-indigo-300">
            Read the guide{' '}
            <IconArrowRight
              className="size-5 transition-transform motion-safe:group-hover:translate-x-1"
              aria-hidden
            />
          </span>
        </div>
        <div className="flex items-center overflow-hidden bg-linear-to-tr from-indigo-200 to-violet-100 px-4 py-7 sm:px-7 dark:from-indigo-950 dark:to-indigo-400/40">
          <div className="aspect-[2/1] w-full overflow-hidden rounded-lg shadow-lg ring-1 ring-black/5">
            <img
              src={src}
              alt=""
              width={width}
              height={height}
              fetchPriority="high"
              className="w-full -translate-y-[37%]"
            />
          </div>
        </div>
      </a>
      <div className="grid gap-4 lg:grid-cols-[1fr_3fr] lg:gap-12">
        <h2 className="text-xl font-semibold tracking-tight lg:pt-7">
          More guides
        </h2>
        <div className="border-t">
          <GuideList paths={others} />
          <p className="mt-7 leading-7 text-slate-700 dark:text-zinc-300 [&_a]:font-medium [&_a]:text-indigo-700 dark:[&_a]:text-indigo-300 [&_a]:underline [&_a]:underline-offset-4">
            Try the <a href={draftingExampleUrl}>reply editor</a> in your
            browser or{' '}
            <a href={composerExampleUrl}>assemble an email in TypeScript</a>{' '}
            with Bun. Explore the <a href="/tools">free prompt tools</a>,{' '}
            <a href="/templates">application templates</a> and{' '}
            <a href="/compare">prompt management comparisons</a>.
          </p>
        </div>
      </div>
    </>
  );
};

const Contents = ({ sections }: Pick<Guide, 'sections'>) => (
  <nav aria-label="On this page" className="text-sm">
    <ul className="space-y-4 border-l pl-4 leading-relaxed text-slate-600 dark:text-zinc-400">
      {sections.map(({ id, title }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            className="hover:text-foreground hover:underline underline-offset-4"
          >
            {title}
          </a>
        </li>
      ))}
      <li>
        <a
          href="#related"
          className="hover:text-foreground hover:underline underline-offset-4"
        >
          Related guides
        </a>
      </li>
    </ul>
  </nav>
);

const Screenshot = ({ screenshot }: Pick<Guide, 'screenshot'>) => (
  <figure className="mt-7">
    <a
      href={screenshot.src}
      className="block cursor-zoom-in rounded-xl border bg-muted/60 p-3 sm:p-6"
    >
      <img
        src={screenshot.src}
        alt={screenshot.alt}
        width={screenshot.width}
        height={screenshot.height}
        loading="lazy"
        style={{ maxWidth: screenshot.width / 2 }}
        className="mx-auto w-full rounded-lg shadow-sm ring-1 ring-black/5"
      />
    </a>
    <figcaption className="mt-3 text-pretty text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
      {screenshot.caption}
    </figcaption>
  </figure>
);

const Article = ({ guide }: { guide: Guide }) => (
  <article>
    <header className="mb-6 border-b pb-7 lg:mb-12 lg:pb-12">
      <h1 className="max-w-4xl text-balance text-4xl font-bold tracking-tight sm:text-[3.4rem] sm:leading-[1.1]">
        {guide.title}
      </h1>
      <p className="mt-5 max-w-3xl text-pretty text-lg leading-relaxed text-slate-700 sm:text-xl sm:leading-8 dark:text-zinc-300">
        {guide.answer}
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button asChild size="lg">
          <a href="/#example">
            Try the example <IconArrowRight aria-hidden />
          </a>
        </Button>
        {guide.showSdkExample && (
          <a
            href={sdkExampleUrl}
            className="inline-flex items-center gap-1 py-2 text-sm font-medium text-indigo-700 underline-offset-4 hover:underline dark:text-indigo-300"
          >
            Run the SDK example{' '}
            <IconArrowUpRight className="size-4" aria-hidden />
          </a>
        )}
        <span className="text-sm text-muted-foreground">No account needed</span>
      </div>
    </header>
    <div className="grid gap-7 lg:grid-cols-[minmax(0,42rem)_1fr] lg:gap-20">
      <aside className="self-start lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1">
        <details className="lg:hidden">
          <summary className="cursor-pointer text-sm font-semibold">
            On this page
          </summary>
          <div className="mt-4">
            <Contents sections={guide.sections} />
          </div>
        </details>
        <div className="hidden lg:block">
          <p className="mb-4 text-sm font-semibold">On this page</p>
          <Contents sections={guide.sections} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground lg:mt-7">
          By Promptly · <time dateTime={published}>25 December 2026</time>
        </p>
      </aside>
      <div className="min-w-0 space-y-12 lg:col-start-1 lg:row-start-1">
        {guide.sections.map(({ id, title, body }) => (
          <section key={id}>
            <h2
              id={id}
              className="mb-5 scroll-mt-24 text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              {title}
            </h2>
            <div className="space-y-5 text-base leading-7 wrap-anywhere text-slate-700 sm:text-[1.0625rem] sm:leading-8 dark:text-zinc-300 [&_a]:font-medium [&_a]:text-indigo-700 dark:[&_a]:text-indigo-300 [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-foreground [&_code]:text-[0.9em] [&_pre]:whitespace-pre-wrap [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:p-5 [&_pre]:text-base [&_pre]:leading-6 [&_pre]:text-slate-100 [&_ol]:list-decimal [&_ul]:list-disc [&_li]:ml-6 [&_li]:mt-3 [&_li]:pl-1 [&_blockquote]:border-l-2 [&_blockquote]:border-indigo-500 [&_blockquote]:pl-5 [&_blockquote]:text-foreground">
              {body}
            </div>
            {id === guide.screenshot.after && (
              <Screenshot screenshot={guide.screenshot} />
            )}
          </section>
        ))}
        <section className="border-t pt-10">
          <h2
            id="related"
            className="scroll-mt-24 text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            Related guides
          </h2>
          <GuideList paths={guide.related} />
        </section>
      </div>
    </div>
  </article>
);

const GuidesPage = () => {
  const { pathname } = useLocation();
  const guide =
    pathname === '/guides' ? undefined : guides[pathname as GuidePath];
  return (
    <>
      <Navigation />
      <main className="mx-auto max-w-6xl px-5 pt-26 pb-20 sm:px-10 sm:pt-32">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-2 text-sm text-muted-foreground"
        >
          <a href="/" className="hover:text-foreground">
            Promptly
          </a>
          <IconChevronRight aria-hidden className="size-4" />
          {guide ? (
            <a
              className="font-medium text-indigo-700 hover:underline dark:text-indigo-300"
              href="/guides"
            >
              Guides
            </a>
          ) : (
            <span aria-current="page">Guides</span>
          )}
        </nav>
        {guide ? <Article guide={guide} /> : <GuideIndex />}
      </main>
      <FooterSection />
    </>
  );
};

export default GuidesPage;
