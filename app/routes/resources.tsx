import { IconArrowUpRight, IconChevronRight } from '@tabler/icons-react';
import { useLocation } from 'react-router';
import { FooterSection } from '~/components/landing/footer-section';
import { Navigation } from '~/components/landing/navigation';
import { ToolIndex, ToolRail, tools } from '~/components/workbench/catalog';
import { Challenge } from '~/components/workbench/challenge';
import {
  CompareList,
  Comparison,
  comparisons,
} from '~/components/workbench/compare';
import { Research } from '~/components/workbench/research';
import { Templates } from '~/components/workbench/templates';
import { Local, Next, row } from '~/components/workbench/ui';
import { useHydrated } from '~/hooks/use-hydrated';
import {
  breadcrumbs,
  type ComparisonPath,
  marketingMeta,
  marketingOrigin,
  publisher,
  type ResourcePath,
  resourcePreview,
  type ToolPath,
} from '~/lib/marketing';
import { cn } from '~/lib/utils';
import type { Route } from './+types/resources';

const sections = {
  '/tools': {
    title: 'Free AI prompt tools',
    description:
      'Estimate spend, check a template or compare drafts. Eight tools that run in your browser without an account or API key.',
    render: ToolIndex,
  },
  '/research': {
    title: 'AI support prompts, tested on 12 tickets',
    description:
      'Compare 24 replies from two prompts, download the blind reviews and calculate what a million AI emails cost at different model prices.',
    render: Research,
  },
  '/templates': {
    title: 'AI application templates',
    description:
      'Try six working demos with fictional data, deploy your own app or import an n8n workflow. Start with a sample before connecting live prompts.',
    render: Templates,
  },
  '/compare': {
    title: 'Compare prompt management tools',
    description:
      'Find a home for your prompts. Compare how teams write, test and publish with Promptly, a spreadsheet or an AI development platform.',
    render: CompareList,
  },
  '/challenge': {
    title: 'Which reply would you ship?',
    description:
      'Read a fictional customer ticket and choose a response to reveal the instructions behind it. The featured case rotates every Monday.',
    render: Challenge,
  },
};
const data = { ...sections, ...tools, ...comparisons };
const links = [
  ['/tools', 'Tools'],
  ['/templates', 'Templates'],
  ['/challenge', 'Challenge'],
  ['/research', 'Research'],
  ['/compare', 'Compare'],
] as const;

export const meta = ({ location }: Route.MetaArgs) => {
  const path = location.pathname as ResourcePath;
  const { title, description } = data[path];
  const url = marketingOrigin + path;
  const image = marketingOrigin + resourcePreview(path);
  const page =
    path in tools
      ? {
          '@type': 'WebApplication',
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }
      : path in comparisons || path === '/research'
        ? {
            '@type': 'Article',
            author: publisher,
            publisher,
            datePublished: '2026-12-29',
            ...(path === '/research' ? { dateModified: '2026-12-30' } : {}),
            mainEntityOfPage: url,
          }
        : { '@type': path === '/challenge' ? 'WebPage' : 'CollectionPage' };
  const parent = links.find(([href]) => path.startsWith(`${href}/`));
  const trail = parent
    ? [
        breadcrumbs([
          { name: publisher.name, item: publisher.url },
          { name: parent[1], item: marketingOrigin + parent[0] },
          { name: title, item: url },
        ]),
      ]
    : [];
  return [
    ...marketingMeta({
      title: `${title} | Promptly`,
      path,
      description,
      image,
    }),
    ...(path === '/challenge'
      ? [
          {
            tagName: 'link' as const,
            rel: 'alternate',
            type: 'application/rss+xml',
            title: 'Which reply would you ship?',
            href: 'https://app.promptlycms.com/api/challenge/feed.xml',
          },
        ]
      : []),
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          { ...page, name: title, headline: title, url, description, image },
          ...(path === '/research'
            ? [
                {
                  '@type': 'Dataset',
                  name: 'Support replies with and without a clarification instruction',
                  description:
                    'Twelve fictional support tickets, two fixed prompts, 24 on-device replies and blind scores from two AI reviewers for missing details and unsupported claims.',
                  url: `${url}#support-study`,
                  datePublished: '2026-12-30',
                  creator: publisher,
                  isAccessibleForFree: true,
                  distribution: {
                    '@type': 'DataDownload',
                    encodingFormat: 'text/csv',
                    contentUrl: `${marketingOrigin}/studies/support-2026-12/results.csv`,
                  },
                },
              ]
            : []),
          ...trail,
        ],
      },
    },
  ];
};

const Resources = () => {
  const ready = useHydrated();
  const path = useLocation().pathname as ResourcePath;
  const { title, description } = data[path];
  const tool = path in tools ? tools[path as ToolPath] : null;
  const comparison = path in comparisons;
  const View =
    path in sections ? sections[path as keyof typeof sections].render : null;
  return (
    <>
      <Navigation />
      <main className="mx-auto max-w-7xl px-4 pt-20 pb-14 sm:px-6 sm:pt-24 lg:px-8">
        <nav
          aria-label="Resources"
          className="mb-8 flex items-center justify-between gap-x-1 border-b sm:mb-11 sm:justify-start sm:gap-x-7"
        >
          {links.map(([url, label]) => (
            <a
              key={url}
              href={url}
              aria-current={
                path === url
                  ? 'page'
                  : path.startsWith(`${url}/`)
                    ? 'location'
                    : undefined
              }
              className="border-b-2 border-transparent py-3 text-xs font-medium text-muted-foreground hover:text-foreground [&[aria-current]]:border-foreground [&[aria-current]]:text-foreground sm:text-sm max-[347px]:text-[11px]"
            >
              {label}
            </a>
          ))}
          <a
            href="https://app.promptlycms.com/collections"
            className="ml-auto hidden items-center gap-1 py-3 text-sm text-muted-foreground hover:text-foreground sm:flex"
          >
            Prompt collections{' '}
            <IconArrowUpRight className="size-4" aria-hidden />
          </a>
        </nav>
        <div
          className={cn(
            tool
              ? 'grid gap-9 lg:grid-cols-[13.25rem_minmax(0,1fr)] xl:gap-14'
              : path === '/tools'
                ? ''
                : 'mx-auto max-w-4xl',
          )}
        >
          {tool && <ToolRail active={path as ToolPath} />}
          <div className="min-w-0">
            <header className="mb-7 sm:mb-9">
              {(comparison || tool) && (
                <div className={cn(row, 'mb-4 text-sm text-muted-foreground')}>
                  <a
                    className="flex items-center gap-1.5 hover:text-foreground"
                    href={tool ? '/tools' : '/compare'}
                  >
                    {tool ? 'All tools' : 'All comparisons'}
                    <IconChevronRight aria-hidden className="size-3.5" />
                  </a>
                  {tool && <Local />}
                </div>
              )}
              <h1
                className={cn(
                  'text-balance text-3xl leading-[1.1] font-semibold tracking-[-0.032em]',
                  tool ? 'sm:text-[2.625rem]' : 'sm:text-[3.25rem]',
                )}
              >
                {title}
              </h1>
              <p className="mt-3 max-w-[43rem] text-pretty leading-7 text-muted-foreground sm:text-lg">
                {description}
              </p>
            </header>
            <fieldset
              disabled={!ready}
              aria-busy={!ready}
              aria-label={title}
              className="min-w-0"
            >
              {tool ? (
                <tool.render />
              ) : comparison ? (
                <Comparison path={path as ComparisonPath} />
              ) : View ? (
                <View />
              ) : null}
            </fieldset>
            {path === '/tools' ? (
              <Next
                title="Already have prompts in code?"
                href="/templates"
                action="Explore templates"
              >
                Get the local audit, install the agent skill or try a complete
                example.
              </Next>
            ) : (
              <Next
                title="Review the next change with your team"
                href="https://docs.promptlycms.com/mcp/team-setup/"
                action="Set up a review"
              >
                Connect an assistant and let a teammate check a draft before it
                reaches your app.
              </Next>
            )}
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  );
};
export default Resources;
