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

export const marketingPaths = [
  '/',
  '/contact',
  '/security',
  '/privacy',
  '/terms',
  '/guides',
  ...guidePaths,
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

export const marketingMeta = ({
  title,
  description,
  path,
  image = 'https://images.keepfre.sh/app/images/og-image.png',
}: {
  title: string;
  description: string;
  path: MarketingPath;
  image?: string;
}) => {
  const url = marketingOrigin + path;
  return [
    { title },
    { name: 'description', content: description },
    { tagName: 'link' as const, rel: 'canonical', href: url },
    { property: 'og:site_name', content: 'Promptly' },
    { property: 'og:locale', content: 'en_GB' },
    {
      property: 'og:type',
      content: path.startsWith('/guides/') ? 'article' : 'website',
    },
    { property: 'og:url', content: url },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: image },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
  ];
};
