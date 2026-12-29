import {
  IconArrowUpRight,
  IconChevronDown,
  IconClock,
  IconLink,
  IconLock,
  IconMessage2,
  IconTrash,
  IconWorld,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { CollectionDialog } from '~/components/sharing/collection-dialog';
import { Problem, ReviewDialog, useSharing } from '~/components/sharing/manage';
import { expires } from '~/components/sharing/public';
import { Replies } from '~/components/sharing/replies';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { orgContext } from '~/context';
import {
  adminGuard,
  sharingAdmin,
  sharingDashboard,
} from '~/lib/sharing.server';
import type { Route } from './+types/sharing';

export const meta = () => [{ title: 'Sharing | Promptly' }];
export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const org = context.get(orgContext);
  if (!['owner', 'admin'].includes(org.memberRole)) return null;
  const admin = sharingAdmin(context);
  const promptId = new URL(request.url).searchParams.get('prompt');
  const source = promptId
    ? await admin.db
        .prepare(`SELECT substr(p.name,1,80) AS name, coalesce(v.user_message,'') AS body
   FROM prompt p JOIN prompt_version v ON v.prompt_id=p.id
   WHERE p.id=? AND p.organization_id=? AND p.deleted_at IS NULL AND ${adminGuard}
   ORDER BY (v.published_at IS NULL) DESC, v.major DESC,v.minor DESC,v.patch DESC LIMIT 1`)
        .bind(promptId, admin.org, admin.org, admin.user)
        .first<{ name: string; body: string }>()
    : null;
  return {
    ...(await sharingDashboard(admin)),
    source,
    missing: !!promptId && !source,
    promptId,
    org: admin.org,
  };
};

const Remove = ({
  id,
  kind,
  name,
}: {
  id: string;
  kind: 'review' | 'collection';
  name: string;
}) => {
  const { send, busy, error } = useSharing();
  const [open, setOpen] = useState(false);
  const { revalidate } = useRevalidator();
  const label = kind === 'review' ? 'Revoke link' : 'Remove collection';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`${label} for ${name}`}
          size="icon-sm"
          className="text-muted-foreground hover:text-destructive"
        >
          <IconTrash />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            “{name}” will become unavailable immediately.{' '}
            {kind === 'review'
              ? 'This permanently deletes its replies, votes and feedback.'
              : 'This also removes live embeds. Copies saved by other people will remain.'}
          </DialogDescription>
        </DialogHeader>
        <Problem message={error} />
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if ((await send({ intent: 'remove', id, kind }))?.ok) {
                setOpen(false);
                void revalidate();
              }
            }}
          >
            {label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Sharing = ({ loaderData }: Route.ComponentProps) => {
  const { revalidate, state } = useRevalidator();
  if (!loaderData)
    return (
      <main className="p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sharing</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Ask a workspace admin to manage review links and public collections.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <a href="/collections">Browse prompt collections</a>
        </Button>
      </main>
    );
  const { reviews, collections, source, org } = loaderData;
  return (
    <main className="mx-auto grid w-full min-w-0 max-w-4xl gap-10 px-4 py-7 sm:px-7 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Sharing</h1>
        <Button variant="ghost" size="sm" asChild>
          <a href="/collections">
            Browse public collections <IconArrowUpRight />
          </a>
        </Button>
      </div>
      <section className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h2 className="flex items-center gap-2 font-semibold">
              <IconLock size={18} />
              Private reviews
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Get a second opinion on two replies. Anyone with the link can vote
              and leave feedback until it expires.
            </p>
          </div>
          <ReviewDialog refresh>
            <Button size="sm">
              <IconLink />
              Create review
            </Button>
          </ReviewDialog>
        </div>
        <div className="min-w-0 divide-y overflow-hidden rounded-xl border bg-card">
          {reviews.length === 0 && (
            <div className="flex flex-wrap items-center gap-3 p-5 text-sm text-muted-foreground">
              <IconMessage2 className="size-5" />
              No active links. Reviews and votes are deleted after expiry.
            </div>
          )}
          {reviews.map((review) => {
            const a = review.votes.filter((v) => v.choice === 'A').length;
            const total = review.votes.length;
            const feedback = review.votes.filter((v) => v.feedback);
            return (
              <div
                key={review.id}
                className="flex items-start gap-3 p-4 sm:p-5"
              >
                <details className="group min-w-0 flex-1">
                  <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0 flex-1">
                      <h3 className="wrap-anywhere text-sm font-semibold">
                        {review.question}
                      </h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <IconClock size={14} />
                          Expires {expires(review.expiresAt)}
                        </span>
                        <span>
                          {total} {total === 1 ? 'vote' : 'votes'}
                        </span>
                      </p>
                    </div>
                    <IconChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-5 grid gap-5">
                    <div>
                      <div className="flex justify-between text-sm font-medium">
                        <span>A · {a}</span>
                        <span>B · {total - a}</span>
                      </div>
                      <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="bg-indigo-600 dark:bg-indigo-400"
                          style={{ flex: a }}
                        />
                        <div
                          className="bg-emerald-600 dark:bg-emerald-400"
                          style={{ flex: total - a }}
                        />
                      </div>
                    </div>
                    <Replies review={review} />
                    {feedback.length > 0 && (
                      <ul className="grid gap-3">
                        {feedback.map((v, index) => (
                          <li
                            className="flex items-start gap-2 text-sm leading-6"
                            // biome-ignore lint/suspicious/noArrayIndexKey: anonymous duplicate comments have no public IDs
                            key={`${index}-${v.choice}`}
                          >
                            <Badge variant="secondary">{v.choice}</Badge>
                            <span className="whitespace-pre-wrap wrap-anywhere">
                              {v.feedback}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
                <Remove name={review.question} kind="review" id={review.id} />
              </div>
            );
          })}
        </div>
        {reviews.length > 0 && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="max-w-md text-xs leading-5 text-muted-foreground">
              Votes are informal. Save any feedback you need before the link
              expires.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void revalidate()}
              disabled={state === 'loading'}
            >
              Refresh votes
            </Button>
          </div>
        )}
      </section>
      <section className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h2 className="flex items-center gap-2 font-semibold">
              <IconWorld size={18} />
              Public collections
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Submit a separate copy for moderation. Once approved, examples are
              searchable and anyone can copy or embed them.
            </p>
          </div>
          <CollectionDialog
            key={org + (loaderData.promptId ?? '')}
            source={source ?? undefined}
          />
        </div>
        {loaderData.missing && (
          <Problem message="The selected prompt isn’t available in this workspace." />
        )}
        <div className="min-w-0 divide-y overflow-hidden rounded-xl border bg-card">
          {!collections.length && (
            <p className="p-5 text-sm text-muted-foreground">
              No collections submitted. Your workspace prompts stay private.
            </p>
          )}
          {collections.map(({ id, title, status }) => (
            <div key={id} className="flex flex-wrap items-center gap-3 p-4">
              <h3 className="min-w-28 flex-1 wrap-anywhere text-sm font-medium">
                {status === 'approved' ? (
                  <a
                    className="underline underline-offset-4"
                    href={`/collections/${id}`}
                  >
                    {title}
                  </a>
                ) : (
                  title
                )}
              </h3>
              <Badge variant={status === 'approved' ? 'default' : 'secondary'}>
                {
                  {
                    approved: 'Public',
                    pending: 'In review',
                    declined: 'Declined',
                  }[status]
                }
              </Badge>
              <Remove kind="collection" id={id} name={title} />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
export default Sharing;
