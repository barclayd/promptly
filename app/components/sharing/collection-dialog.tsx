import { IconPlus, IconTrash, IconWorld } from '@tabler/icons-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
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
  type CollectionInput,
  collectionSchema,
} from '~/lib/validations/sharing';
import { Confirmation, Problem, useSharing } from './manage';

type Source = { name: string; body: string };
const ComposeCollection = ({
  source,
  onClose,
}: {
  source?: Source;
  onClose: () => void;
}) => {
  const { busy, send, error } = useSharing();
  const [collection, setCollection] = useState<CollectionInput>({
    title: '',
    description: '',
    examples: [source ?? { name: '', body: '' }],
  });
  const [preview, setPreview] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [issue, setIssue] = useState('');
  const update = (index: number, patch: Partial<Source>) =>
    setCollection({
      ...collection,
      examples: collection.examples.map((item, i) =>
        index === i ? { ...item, ...patch } : item,
      ),
    });
  if (submitted)
    return (
      <>
        <DialogHeader>
          <DialogTitle>Submitted for review</DialogTitle>
          <DialogDescription>
            Only your workspace admins and Promptly moderators can see this
            submission until it’s approved. You can withdraw it at any time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </>
    );
  return (
    <form
      className="grid min-w-0 gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!preview) {
          const validated = collectionSchema.safeParse(collection);
          if (!validated.success) {
            setIssue(validated.error.issues[0].message);
            return;
          }
          setIssue('');
          setCollection(validated.data);
          setPreview(true);
          return;
        }
        if (
          (await send({ intent: 'collection', collection, confirmed: true }))
            ?.ok
        )
          setSubmitted(true);
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {preview ? 'Check your public collection' : 'Submit a collection'}
        </DialogTitle>
        <DialogDescription>
          Share up to six examples as a separate copy.{' '}
          {preview
            ? 'Later edits in your workspace won’t change these examples.'
            : source
              ? 'Start with your saved user prompt. Remove private data before continuing.'
              : 'Use fictional examples and remove all private information.'}
        </DialogDescription>
      </DialogHeader>
      {preview ? (
        <div className="grid min-w-0 gap-4">
          <div className="wrap-anywhere">
            <h3 className="text-xl font-semibold tracking-tight">
              {collection.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {collection.description}
            </p>
          </div>
          {collection.examples.map((item, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static preview of form positions
              key={`${i}-${item.name}`}
              className="min-w-0 wrap-anywhere rounded-lg border"
            >
              <h4 className="border-b bg-muted/40 px-4 py-3 font-medium">
                {item.name}
              </h4>
              <p className="whitespace-pre-wrap p-4 text-sm leading-6">
                {item.body}
              </p>
            </div>
          ))}
          <Confirmation publicCopy />
        </div>
      ) : (
        <>
          <label
            className="grid gap-2 text-sm font-medium"
            htmlFor="share-title"
          >
            Collection name
            <Input
              id="share-title"
              required
              minLength={3}
              maxLength={72}
              placeholder="Customer support replies"
              value={collection.title}
              onChange={(e) =>
                setCollection({ ...collection, title: e.target.value })
              }
            />
          </label>
          <label
            className="grid gap-2 text-sm font-medium"
            htmlFor="share-description"
          >
            Description
            <Textarea
              id="share-description"
              required
              minLength={12}
              maxLength={220}
              placeholder="What can someone do with these prompts?"
              value={collection.description}
              onChange={(e) =>
                setCollection({ ...collection, description: e.target.value })
              }
            />
          </label>
          {collection.examples.map((item, i) => (
            <fieldset
              className="grid min-w-0 gap-3 rounded-lg border p-4"
              // biome-ignore lint/suspicious/noArrayIndexKey: fields use controlled values by form position
              key={i}
            >
              <legend className="px-1 text-sm font-medium">
                Example {i + 1}
              </legend>
              <label className="grid gap-2 text-sm" htmlFor={`name-${i}`}>
                Prompt name
                <Input
                  id={`name-${i}`}
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Delivery update"
                  value={item.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
              </label>
              <label className="grid gap-2 text-sm" htmlFor={`body-${i}`}>
                User prompt
                <Textarea
                  id={`body-${i}`}
                  required
                  minLength={10}
                  maxLength={3500}
                  value={item.body}
                  className="min-h-28 max-h-64 leading-6"
                  onChange={(e) => update(i, { body: e.target.value })}
                  placeholder={`Reply to the following ticket in two sentences. \${ticket}`}
                />
              </label>
              <div className="flex items-center justify-between gap-3 text-xs leading-5 text-muted-foreground">
                <p>
                  Use {`\${ticket}`} for editable inputs.{' '}
                  {item.body.length.toLocaleString('en-GB')} / 3,500
                </p>
                {collection.examples.length > 1 && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove example ${i + 1}`}
                    onClick={() =>
                      setCollection({
                        ...collection,
                        examples: collection.examples.filter(
                          (_, idx) => i !== idx,
                        ),
                      })
                    }
                  >
                    <IconTrash />
                  </Button>
                )}
              </div>
            </fieldset>
          ))}
          {collection.examples.length < 6 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() =>
                setCollection({
                  ...collection,
                  examples: [...collection.examples, { name: '', body: '' }],
                })
              }
            >
              <IconPlus />
              Add example
            </Button>
          )}
        </>
      )}
      <Problem message={issue || error} />
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={preview ? () => setPreview(false) : onClose}
        >
          {preview ? 'Edit collection' : 'Cancel'}
        </Button>
        <Button disabled={busy} type="submit">
          {preview ? 'Submit for approval' : 'Preview collection'}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const CollectionDialog = ({ source }: { source?: Source }) => {
  const [open, setOpen] = useState(!!source);
  const { revalidate } = useRevalidator();
  const close = () => {
    setOpen(false);
    void revalidate();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <IconWorld />
          Submit a collection
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <ComposeCollection source={source} onClose={close} />
      </DialogContent>
    </Dialog>
  );
};
