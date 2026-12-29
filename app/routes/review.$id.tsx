import { IconCheck, IconClock, IconSend } from '@tabler/icons-react';
import { useCallback, useState } from 'react';
import { expires, PublicHeader } from '~/components/sharing/public';
import { Replies } from '~/components/sharing/replies';
import { Button } from '~/components/ui/button';
import { Textarea } from '~/components/ui/textarea';
import type { Review } from '~/lib/validations/sharing';
import type { Route } from './+types/review.$id';

export const meta = () => [
  { title: 'Private review | Promptly' },
  { name: 'robots', content: 'noindex, nofollow' },
  { name: 'referrer', content: 'no-referrer' },
];

const requestReview = async (
  id: string,
  secret: string,
  fields: Record<string, string>,
  signal?: AbortSignal,
) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...fields, key: secret }))
    form.set(key, value);
  const response = await fetch(`/review/${id}/access`, {
    method: 'POST',
    body: form,
    signal,
    cache: 'no-store',
    redirect: 'error',
  });
  const data = (await response.json()) as {
    snapshot?: Review;
    voted?: boolean;
    error?: string;
  };
  if (!response.ok || data.error)
    throw new Error(data.error || 'The review could not be opened.');
  return data;
};

const ReviewPage = ({ id }: { id: string }) => {
  const [loaded, setLoaded] = useState<{
    review: Review;
    secret: string;
    receipt: string;
  }>();
  const [voted, setVoted] = useState(false);
  const [choice, setChoice] = useState<'A' | 'B'>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const open = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const controller = new AbortController();
      const secret = window.location.hash.slice(1);
      if (!/^[\w-]{21}$/.test(id) || !/^[\w-]{36}$/.test(secret)) {
        setError(
          'Open the complete link from the person who shared this review.',
        );
        return;
      }
      requestReview(id, secret, { intent: 'open' }, controller.signal)
        .then(({ snapshot, voted }) => {
          if (!snapshot || controller.signal.aborted) return;
          setLoaded({ review: snapshot, secret, receipt: crypto.randomUUID() });
          setVoted(!!voted);
        })
        .catch((e: unknown) => {
          if (!controller.signal.aborted)
            setError(
              e instanceof Error && e.message.startsWith('This review')
                ? e.message
                : 'Could not load the review. Check your connection and refresh.',
            );
        });
      const reset = () => window.location.reload();
      window.addEventListener('hashchange', reset);
      return () => {
        controller.abort();
        window.removeEventListener('hashchange', reset);
      };
    },
    [id],
  );
  return (
    <div ref={open}>
      <PublicHeader review />
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
        {voted ? (
          <div className="mx-auto max-w-sm text-center">
            <IconCheck className="mx-auto mb-5 size-12 rounded-full bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400" />
            <h1 className="mb-3 text-2xl font-semibold tracking-tight">
              Vote recorded
            </h1>
            <p className="text-muted-foreground">
              Thanks for reviewing the replies. Your response is visible to the
              workspace admins.
            </p>
          </div>
        ) : loaded ? (
          <form
            className="grid gap-7"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!choice || pending) return;
              const feedback = String(
                new FormData(event.currentTarget).get('feedback') ?? '',
              );
              setPending(true);
              setError('');
              try {
                const data = await requestReview(id, loaded.secret, {
                  intent: 'vote',
                  choice,
                  feedback,
                  receipt: loaded.receipt,
                });
                setVoted(!!data.voted);
              } catch (e) {
                setError(
                  e instanceof Error &&
                    /^(This review|Choose a reply|The review)/.test(e.message)
                    ? e.message
                    : 'Unable to confirm your vote. Check your connection and try again.',
                );
              } finally {
                setPending(false);
              }
            }}
          >
            <div>
              <p className="mb-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <IconClock size={16} />
                Expires {expires(loaded.review.expiresAt)}
              </p>
              <h1 className="max-w-3xl wrap-anywhere text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                {loaded.review.question}
              </h1>
            </div>
            <fieldset className="min-w-0" disabled={pending}>
              <legend className="mb-3 text-sm text-muted-foreground">
                Select the reply you prefer.
              </legend>
              <Replies
                review={loaded.review}
                choose={setChoice}
                selected={choice}
              />
            </fieldset>
            <label
              className="grid gap-2 text-sm font-medium"
              htmlFor="review-feedback"
            >
              What made the difference? (optional)
              <Textarea
                id="review-feedback"
                disabled={pending}
                name="feedback"
                maxLength={600}
                placeholder="Keep feedback free of personal details."
                className="min-h-24 font-normal"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-md text-sm text-muted-foreground">
                Your vote and feedback go to the workspace admins. Your name and
                email stay private.
              </p>
              <Button size="lg" disabled={!choice || pending}>
                <IconSend />
                {pending ? 'Sending…' : 'Send vote'}
              </Button>
            </div>
          </form>
        ) : !error ? (
          <p role="status">Opening your review…</p>
        ) : (
          <h1 className="mb-3 text-2xl font-semibold">Review unavailable</h1>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <noscript>Turn on JavaScript to open this private review.</noscript>
      </main>
    </div>
  );
};
export default ({ params }: Route.ComponentProps) => (
  <ReviewPage key={params.id} id={params.id} />
);
