import { PromptExample } from '~/components/sharing/examples';
import { cloudflareContext } from '~/context';
import { exampleFrom } from '~/lib/collections.server';
import type { Route } from './+types/embed.$id.$item';
export const meta = () => [
  { title: 'Interactive prompt example' },
  { name: 'robots', content: 'noindex, nofollow' },
];
export const loader = async ({
  context,
  params,
  request,
}: Route.LoaderArgs) => ({
  ...(await exampleFrom(
    context.get(cloudflareContext).env.promptly,
    params.id,
    params.item,
  )),
  credit: new URL(request.url).searchParams.get('credit') !== '0',
});
export default ({ loaderData, params }: Route.ComponentProps) => (
  <main>
    <PromptExample
      embedded
      showCredit={loaderData.credit}
      id={params.id}
      item={Number(params.item)}
      example={loaderData.example}
    />
  </main>
);
