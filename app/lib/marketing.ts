export const marketingPaths = [
  '/',
  '/contact',
  '/security',
  '/privacy',
  '/terms',
  '/guides/move-prompts-out-of-code',
  '/guides/prompt-cms-vs-git',
] as const;

export type MarketingPath = (typeof marketingPaths)[number];

export const isMarketingPath = (path: string): path is MarketingPath =>
  marketingPaths.some((item) => item === path);

export const marketingOrigin = 'https://promptlycms.com';

export const marketingMeta = ({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: MarketingPath;
}) => {
  const url = marketingOrigin + path;
  const image = 'https://images.keepfre.sh/app/images/og-image.png';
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
