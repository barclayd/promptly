import {
  IconArrowUpRight,
  IconBriefcase,
  IconClipboardList,
  IconHeadset,
  IconShoppingBag,
  IconSpeakerphone,
  IconUsers,
} from '@tabler/icons-react';
import { PublicHeader } from '~/components/sharing/public';
import { cloudflareContext } from '~/context';
import { listedCollections } from '~/lib/collections.server';
import { sharingOrigin } from '~/lib/sharing-paths';
import type { Route } from './+types/collections';

export const meta = () => [
  { title: 'Free prompt collections for teams | Promptly' },
  {
    name: 'description',
    content:
      'Try editable AI prompt examples for customer support, ecommerce, recruitment, marketing and sales. Copy a prompt into your workspace as a draft.',
  },
  { tagName: 'link', rel: 'canonical', href: `${sharingOrigin}/collections` },
];
export const loader = ({ context }: Route.LoaderArgs) =>
  listedCollections(context.get(cloudflareContext).env.promptly);
const covers = [
  [IconHeadset, '#4f46e5'],
  [IconShoppingBag, '#0d8576'],
  [IconUsers, '#b44a23'],
  [IconSpeakerphone, '#813db7'],
  [IconBriefcase, '#1b65af'],
] as const;

const Cover = ({ index }: { index: number }) => {
  const [Icon, tone] = covers[index] ?? [IconClipboardList, '#526475'];
  return (
    <span
      aria-hidden="true"
      className="relative my-1 flex h-[74px] w-[60px] shrink-0 items-center justify-center sm:h-[86px] sm:w-[72px]"
    >
      <span
        className="absolute inset-0 rotate-6 rounded-r-lg rounded-l-sm opacity-30 transition-transform motion-safe:group-hover:rotate-12"
        style={{ backgroundColor: tone }}
      />
      <span className="absolute inset-0 translate-x-0.5 -translate-y-0.5 rotate-2 rounded-r-lg rounded-l-sm border bg-background" />
      <span
        className="absolute inset-0 grid place-items-center rounded-l-sm rounded-r-lg border border-black/10 shadow-sm transition-transform motion-safe:group-hover:-rotate-3"
        style={{ backgroundColor: tone }}
      >
        <span className="absolute inset-y-0 left-1 border-x border-l-black/15 border-r-white/20" />
        <Icon className="ml-1 size-7 text-white sm:size-8" stroke={1.6} />
        <span className="absolute -bottom-1 right-2 h-4 w-2 bg-amber-200 [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />
      </span>
    </span>
  );
};

const Collections = ({ loaderData }: Route.ComponentProps) => (
  <>
    <PublicHeader />
    <main className="mx-auto max-w-5xl px-5 pt-9 pb-16 sm:px-8 sm:pt-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Prompt collections
      </h1>
      <p className="mt-3 max-w-lg leading-7 text-muted-foreground">
        Try a prompt with sample details. Copy the result or take the template
        into your workspace as a draft.
      </p>
      <div className="mt-8 border-y">
        {loaderData.map(({ title, id, description, count }, index) => (
          <a
            key={id}
            href={`/collections/${id}`}
            className="group flex items-center gap-5 border-b py-6 transition-colors last:border-0 hover:bg-muted/30 focus-visible:ring-2 sm:gap-8 sm:px-4"
          >
            <Cover index={index} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="wrap-anywhere text-lg font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4 sm:text-xl">
                  {title}
                </h2>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {count} {count === 1 ? 'prompt' : 'prompts'}
                </span>
              </div>
              <p className="mt-1.5 max-w-xl wrap-anywhere text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </div>
            <IconArrowUpRight className="size-5 shrink-0 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
          </a>
        ))}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Have a set of your own?{' '}
        <a
          className="font-medium text-foreground underline underline-offset-4"
          href="/sharing"
        >
          Submit a collection for review
        </a>
      </p>
    </main>
  </>
);
export default Collections;
