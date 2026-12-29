import { IconCheck, IconLink, IconLock, IconWorld } from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';
import { Link, useRevalidator, useRouteLoaderData } from 'react-router';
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
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import {
  type ReviewInput,
  reviewSchema,
  type SharingAction,
} from '~/lib/validations/sharing';
import type { loader as rootLoader } from '~/root';
import { CopyButton, expires } from './public';
import { Replies } from './replies';

const adminRole = (role?: string | null) =>
  role === 'admin' || role === 'owner';

export const useSharing = () => {
  const workspace = useRouteLoaderData<typeof rootLoader>('root');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (input: SharingAction) => {
    if (busy || !workspace?.organizationId) return;
    setBusy(true);
    setError('');
    const form = new FormData();
    form.set('payload', JSON.stringify(input));
    form.set('workspace', workspace.organizationId);
    try {
      const response = await fetch('/sharing/manage', {
        method: 'POST',
        body: form,
        redirect: 'error',
      });
      const result = (await response.json()) as {
        ok?: boolean;
        link?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!response.ok) {
        setError(
          result.error || 'Unable to save. Refresh your workspace and retry.',
        );
        return;
      }
      return result;
    } catch {
      setError(
        'We could not confirm the change. Check Sharing before retrying.',
      );
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, send };
};

export const Confirmation = ({
  publicCopy = false,
}: {
  publicCopy?: boolean;
}) => (
  <label className="flex items-start gap-3 rounded-lg bg-muted/60 p-4 text-sm leading-6">
    <input
      type="checkbox"
      required
      className="mt-1 size-4 shrink-0 accent-indigo-600"
    />
    <span>
      {publicCopy ? (
        <IconWorld className="mr-1 inline size-4" />
      ) : (
        <IconLock className="mr-1 inline size-4" />
      )}
      {publicCopy
        ? 'I have permission to make this text public, searchable, embeddable and reusable after approval.'
        : 'I agree to share this question and both replies with anyone who has the link.'}{' '}
      I removed secrets and personal information.
    </span>
  </label>
);

export const Problem = ({ message }: { message?: string }) =>
  message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;

type Output = { name: string; text: string };
const ReviewForm = ({
  outputs,
  close,
}: {
  outputs: Output[];
  close: () => void;
}) => {
  const { busy, error, send } = useSharing();
  const [step, setStep] = useState<'edit' | 'preview'>('edit');
  const [link, setLink] = useState<{ url: string; expiresAt: number }>();
  const [issue, setIssue] = useState('');
  const [draft, setDraft] = useState<ReviewInput>({
    question: 'Which reply would you send?',
    a: outputs[0]?.text ?? '',
    b: outputs[1]?.text ?? '',
    days: '3',
  });
  if (link)
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconCheck className="size-5 text-emerald-600" />
            Review link ready
          </DialogTitle>
          <DialogDescription>
            Save the link now. We can’t show it again. It expires{' '}
            {expires(link.expiresAt)}.
          </DialogDescription>
        </DialogHeader>
        <Input
          readOnly
          value={link.url}
          onFocus={(e) => e.target.select()}
          aria-label="Private review link"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CopyButton value={link.url} label="Copy review link" />
          <Button variant="ghost" asChild>
            <Link to="/sharing" onClick={close}>
              Manage reviews
            </Link>
          </Button>
        </div>
      </>
    );
  const preview = step === 'preview';
  return (
    <form
      className="grid min-w-0 gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!preview) {
          const result = reviewSchema.safeParse(draft);
          if (!result.success) {
            setIssue(result.error.issues[0].message);
            return;
          }
          setDraft(result.data);
          setIssue('');
          setStep('preview');
          return;
        }
        const result = await send({
          intent: 'review',
          review: draft,
          confirmed: true,
        });
        if (result?.link && result.expiresAt)
          setLink({
            url: window.location.origin + result.link,
            expiresAt: result.expiresAt,
          });
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {preview ? 'Review what you’ll share' : 'Compare two replies'}
        </DialogTitle>
        <DialogDescription>
          {preview
            ? 'Anyone with the link can vote without signing in. Only workspace admins can see feedback.'
            : 'Include just the replies you want reviewed. Prompts, settings and test inputs stay in your workspace.'}
        </DialogDescription>
      </DialogHeader>
      {preview ? (
        <>
          <div className="grid min-w-0 gap-3">
            <p className="wrap-anywhere font-semibold">{draft.question}</p>
            <Replies review={draft} />
          </div>
          <p className="text-sm text-muted-foreground">
            This link accepts up to 100 votes. Replies and feedback are deleted
            on revocation or after {draft.days}{' '}
            {draft.days === '1' ? 'day' : 'days'}.
          </p>
          <Confirmation />
        </>
      ) : (
        <>
          <label
            className="grid gap-2 text-sm font-medium"
            htmlFor="share-question"
          >
            Question
            <Input
              id="share-question"
              required
              minLength={4}
              maxLength={180}
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {(['a', 'b'] as const).map((side) => (
              <div key={side} className="grid min-w-0 gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    className="text-sm font-medium"
                    htmlFor={`share-${side}`}
                  >
                    Reply {side.toUpperCase()}
                  </label>
                  {outputs.length > 0 && (
                    <select
                      className="min-w-0 rounded-md border bg-background p-1 text-xs"
                      aria-label={`Source for reply ${side.toUpperCase()}`}
                      value={outputs.findIndex((o) => o.text === draft[side])}
                      onChange={(e) => {
                        const selected = outputs[Number(e.target.value)];
                        if (selected)
                          setDraft({ ...draft, [side]: selected.text });
                      }}
                    >
                      <option value={-1}>Edited copy</option>
                      {outputs.map((o, index) => (
                        <option key={o.name} value={index}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <Textarea
                  id={`share-${side}`}
                  required
                  value={draft[side]}
                  className="min-h-32 max-h-64 leading-6 sm:min-h-44"
                  maxLength={5000}
                  placeholder="Paste a reply to review"
                  onChange={(e) =>
                    setDraft({ ...draft, [side]: e.target.value })
                  }
                />
                {draft[side].length > 5000 && (
                  <span className="text-sm text-destructive">
                    Trim this reply to 5,000 characters.
                  </span>
                )}
              </div>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            Link expires in
            <select
              className="h-9 rounded-md border bg-background px-3 font-normal"
              value={draft.days}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  days: e.target.value as ReviewInput['days'],
                })
              }
            >
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
            </select>
          </label>
        </>
      )}
      <Problem message={issue || error} />
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={preview ? () => setStep('edit') : close}
        >
          {preview ? 'Edit replies' : 'Cancel'}
        </Button>
        <Button disabled={busy} type="submit">
          {preview ? (
            <>
              <IconLink />
              Create private link
            </>
          ) : (
            'Preview review'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const ReviewDialog = ({
  outputs = [],
  children,
  refresh = false,
}: {
  outputs?: Output[];
  children: ReactNode;
  refresh?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const { revalidate } = useRevalidator();
  const workspace = useRouteLoaderData<typeof rootLoader>('root');
  if (!adminRole(workspace?.memberRole)) return null;
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next && refresh) void revalidate();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <ReviewForm
          key={workspace?.organizationId}
          outputs={outputs}
          close={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
};
