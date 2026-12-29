import { IconCheck, IconX } from '@tabler/icons-react';
import { NavLink, useLoaderData, useSearchParams } from 'react-router';
import { Button } from '~/components/ui/button';
import { Folder } from '~/components/ui/folder';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '~/components/ui/item';
import { PaperStack } from '~/components/ui/paper-stack';
import { PuzzlePieces } from '~/components/ui/puzzle-pieces';
import { cloudflareContext, orgContext } from '~/context';
import {
  type Composer,
  composerStatement,
  dashboardContext,
} from '~/lib/dashboard.server';
import type { Route } from './+types/dashboard';

// Only four lines are visible. Bound the text before serialising the loader data
// and count Unicode code points so the cut never splits a surrogate pair.
const composerPreview = (html: string) => {
  const text = html
    .replace(/<[^<>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.match(/^.{0,256}/u)?.[0] ?? '';
};

// biome-ignore lint/correctness/noEmptyPattern: react router default
export const meta = ({}: Route.MetaArgs) => [
  { title: 'Promptly' },
  {
    name: 'description',
    content: 'The CMS for building AI at scale',
  },
];

export const loader = async ({ context }: Route.LoaderArgs) => {
  const org = context.get(orgContext);
  if (!org) {
    return { latestComposer: null };
  }

  const db = context.get(cloudflareContext).env.promptly;

  const dashboard = context.get(dashboardContext);
  const result = dashboard
    ? dashboard.composer
    : await composerStatement(db, org.organizationId).first<Composer>();

  return {
    latestComposer: result
      ? { name: result.name, content: composerPreview(result.content ?? '') }
      : null,
  };
};

// Two frames approximate a paint after commit. No event carries page data.
const dashboardMounted = (node: HTMLDivElement | null) => {
  if (!node) return;
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (node.isConnected && !document.hidden)
        window.dispatchEvent(new Event('promptly:dashboard'));
    });
  });
  return () => cancelAnimationFrame(frame);
};

export default function Home() {
  const { latestComposer } = useLoaderData<typeof loader>();
  const [searchParams, setSearchParams] = useSearchParams();
  const hasJoined = searchParams.get('joined') === 'true';

  const dismissWelcome = () => {
    setSearchParams({}, { replace: true });
  };

  return (
    <div ref={dashboardMounted} className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            {hasJoined && (
              <Item
                variant="outline"
                className="mb-6 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
              >
                <ItemMedia
                  variant="icon"
                  className="bg-emerald-100 dark:bg-emerald-900/50 border-emerald-200 dark:border-emerald-800"
                >
                  <IconCheck className="text-emerald-600 dark:text-emerald-400" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-emerald-900 dark:text-emerald-100">
                    Welcome to the team!
                  </ItemTitle>
                  <ItemDescription className="text-emerald-700 dark:text-emerald-300">
                    You have successfully joined the organization. You can now
                    collaborate with your team members.
                  </ItemDescription>
                </ItemContent>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={dismissWelcome}
                  className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                >
                  <IconX className="size-4" />
                </Button>
              </Item>
            )}
            <div className="font-semibold text-muted-foreground mb-4">
              Folders
            </div>
            <div className="flex flex-wrap items-end gap-8">
              <NavLink to="/prompts">
                <div className="flex flex-col">
                  <Folder />
                  <h4 className="w-48 text-center my-4">All prompts</h4>
                </div>
              </NavLink>
              <NavLink to="/snippets">
                <div className="flex flex-col">
                  <PuzzlePieces />
                  <h4 className="w-48 text-center my-4">All snippets</h4>
                </div>
              </NavLink>
              <NavLink to="/composers">
                <div className="flex flex-col">
                  <PaperStack
                    title={latestComposer?.name}
                    content={latestComposer?.content}
                  />
                  <h4 className="w-48 text-center my-4">All composers</h4>
                </div>
              </NavLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
