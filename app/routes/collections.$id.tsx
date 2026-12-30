import { IconArrowLeft } from '@tabler/icons-react';
import { PromptExample } from '~/components/sharing/examples';
import { PublicHeader } from '~/components/sharing/public';
import { cloudflareContext } from '~/context';
import { readCollection } from '~/lib/collections.server';
import { breadcrumbs, publicMeta, publisher } from '~/lib/marketing';
import { sharingOrigin } from '~/lib/sharing-paths';
import type { Route } from './+types/collections.$id';

export const loader = ({ context, params }: Route.LoaderArgs) =>
  readCollection(context.get(cloudflareContext).env.promptly, params.id);

export const meta = ({ loaderData: data }: Route.MetaArgs) => {
  if (!data) {
    return [
      { title: 'Collection unavailable | Promptly' },
      { name: 'robots', content: 'noindex' },
    ];
  }

  const index = `${sharingOrigin}/collections`;
  const url = `${index}/${data.id}`;
  return [
    ...publicMeta({
      title: `${data.title} prompts | Promptly`,
      description: data.description,
      url,
    }),
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        ...breadcrumbs([
          { name: publisher.name, item: publisher.url },
          { name: 'Prompt collections', item: index },
          { name: data.title, item: url },
        ]),
      },
    },
  ];
};

export default ({ loaderData }: Route.ComponentProps) => (
  <>
    <PublicHeader />
    <main className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
      <a
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:underline"
        href="/collections"
      >
        <IconArrowLeft size={16} />
        All collections
      </a>
      <h1 className="mt-6 wrap-anywhere text-3xl font-semibold tracking-tight sm:text-4xl">
        {loaderData.title}
      </h1>
      <p className="mt-3 wrap-anywhere leading-7 text-muted-foreground">
        {loaderData.description}
      </p>
      <p className="mt-4 text-sm text-muted-foreground">
        Inputs stay in this browser. Copy to workspace saves the original
        template as a draft.
      </p>
      <div className="mt-7 grid gap-6">
        {loaderData.examples.map((example, item) => (
          <PromptExample
            // biome-ignore lint/suspicious/noArrayIndexKey: immutable snapshots use item position as the public permalink
            key={`${loaderData.id}-${item}-${example.name}`}
            id={loaderData.id}
            item={item}
            example={example}
          />
        ))}
      </div>
      <a
        className="mt-8 inline-block text-sm text-muted-foreground underline underline-offset-4"
        href={`mailto:enquiries@danbarclay.dev?subject=Report%20collection%20${encodeURIComponent(loaderData.id)}`}
      >
        Report this collection
      </a>
    </main>
  </>
);
