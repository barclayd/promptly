export const guidePaths = [
  '/guides/update-prompts-without-redeploying',
  '/guides/move-prompts-out-of-code',
  '/guides/non-developers-edit-prompts',
  '/guides/version-control-ai-prompts',
  '/guides/app-using-old-prompt',
  '/guides/roll-back-production-prompt',
  '/guides/claude-code-mcp-prompts',
  '/guides/prompt-cms-vs-git',
] as const;

export type GuidePath = (typeof guidePaths)[number];

export const toolPaths = [
  '/tools/prompt-cost-calculator',
  '/tools/model-cost-comparison',
  '/tools/prompt-diff',
  '/tools/prompt-variable-validator',
  '/tools/prompt-to-typescript',
  '/tools/json-schema-builder',
  '/tools/mcp-config-generator',
  '/tools/prompt-version-history',
] as const;

export const comparisonPaths = [
  '/compare/langfuse',
  '/compare/promptlayer',
  '/compare/langsmith',
  '/compare/humanloop-alternatives',
  '/compare/notion',
  '/compare/google-sheets',
  '/compare/migrate-hardcoded-prompts',
  '/compare/prompt-management-tools',
] as const;

export const resourcePaths = [
  '/tools',
  ...toolPaths,
  '/templates',
  '/challenge',
  '/research',
  '/compare',
  ...comparisonPaths,
] as const;
export type ResourcePath = (typeof resourcePaths)[number];
export type ToolPath = (typeof toolPaths)[number];
export type ComparisonPath = (typeof comparisonPaths)[number];
export const isResourcePath = (path: string): path is ResourcePath =>
  resourcePaths.some((item) => item === path);

export const marketingPaths = [
  '/',
  '/demo',
  '/contact',
  '/security',
  '/privacy',
  '/terms',
  '/guides',
  ...guidePaths,
  ...resourcePaths,
] as const;

export type MarketingPath = (typeof marketingPaths)[number];

export const isMarketingPath = (path: string): path is MarketingPath =>
  marketingPaths.some((item) => item === path);

export const marketingOrigin = 'https://promptlycms.com';
export const sdkExampleUrl =
  'https://github.com/barclayd/promptly-package/tree/main/docs/examples';
export const cmsDraftingGuideUrl =
  'https://docs.promptlycms.com/guides/embedded-cms-drafting/';
export const draftingExampleUrl = `${cmsDraftingGuideUrl}#try-the-editor`;
export const composerExampleUrl =
  'https://docs.promptlycms.com/guides/fetching-composers/#run-the-email-example';

export const publisher = {
  '@type': 'Organization',
  '@id': `${marketingOrigin}/#organization`,
  name: 'Promptly',
  url: `${marketingOrigin}/`,
};
export const breadcrumbs = (crumbs: { name: string; item: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    ...crumb,
  })),
});
export const brandPreview = '/social/promptly-cms.png';

type Preview = {
  title: string;
  description: string;
  image?: string;
};

export const publicMeta = ({
  title,
  description,
  url,
  image = marketingOrigin + brandPreview,
  article = false,
}: Preview & {
  url: string;
  article?: boolean;
}) => {
  return [
    { title },
    { name: 'description', content: description },
    { name: 'robots', content: 'max-image-preview:large' },
    { tagName: 'link' as const, rel: 'canonical', href: url },
    { property: 'og:site_name', content: 'Promptly' },
    { property: 'og:locale', content: 'en_GB' },
    {
      property: 'og:type',
      content: article ? 'article' : 'website',
    },
    { property: 'og:url', content: url },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: image },
    {
      property: 'og:image:alt',
      content: image.endsWith(brandPreview)
        ? 'Promptly, the prompt CMS for teams building with AI'
        : title,
    },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
  ];
};

export const marketingMeta = ({
  path,
  ...preview
}: Preview & { path: MarketingPath }) =>
  publicMeta({
    ...preview,
    url: marketingOrigin + path,
    article:
      path.startsWith('/guides/') ||
      path.startsWith('/compare/') ||
      path === '/research',
  });

export const resourcePreview = (path: ResourcePath) =>
  `/social/${path.slice(1).replaceAll('/', '-')}.png`;
