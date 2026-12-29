import {
  IconArrowUpRight,
  IconBraces,
  IconCode,
  IconFilePlus,
  IconVariable,
} from '@tabler/icons-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import { sharingOrigin } from '~/lib/sharing-paths';
import type { Collection } from '~/lib/validations/sharing';
import { CopyButton } from './public';

type EntryProps = {
  example: Collection['examples'][number];
  id: string;
  item: number;
};

const EmbedDialog = ({ id, item }: Pick<EntryProps, 'id' | 'item'>) => {
  const [attribution, setAttribution] = useState(true);
  const source = `${sharingOrigin}/embed/${id}/${item}${attribution ? '' : '?credit=0'}`;
  const snippet = `<iframe src="${source}" title="Interactive prompt example" allow="clipboard-write" width="100%" height="460" loading="lazy" referrerpolicy="no-referrer" style="border:0"></iframe>`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <IconCode /> Embed
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Embed this prompt</DialogTitle>
          <DialogDescription>
            Readers can edit example inputs in their browser. No prompt runs or
            API keys are needed.
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-indigo-600"
            checked={attribution}
            onChange={(e) => setAttribution(e.target.checked)}
          />
          Show a link to this collection
        </label>
        <Textarea
          aria-label="Embed code"
          readOnly
          value={snippet}
          onFocus={(e) => e.target.select()}
          className="font-mono text-xs leading-6"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CopyButton value={snippet} label="Copy embed code" />
          <Button variant="ghost" size="sm" asChild>
            <a
              href={`/embed/${id}/${item}${attribution ? '' : '?credit=0'}`}
              target="_blank"
              rel="noreferrer"
            >
              Preview embed <IconArrowUpRight />
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const subscribe = () => () => {};
const variablePattern = /\$\{([A-Za-z_][A-Za-z0-9_]{0,48})\}/g;
export const PromptExample = ({
  id,
  item,
  example,
  embedded = false,
  showCredit = true,
}: EntryProps & { embedded?: boolean; showCredit?: boolean }) => {
  // Prevent input during hydration from being discarded on the first render.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [values, setValues] = useState(new Map<string, string>());
  const variables = [
    ...new Set(Array.from(example.body.matchAll(variablePattern), (m) => m[1])),
  ].slice(0, 8);
  const body = example.body.replace(
    variablePattern,
    (token, name) => values.get(name) || token,
  );
  const fullLink = `/collections/${id}#example-${item}`;
  return (
    <article
      id={`example-${item}`}
      className="min-w-0 overflow-hidden rounded-xl border bg-card shadow-xs"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-4 py-3 sm:px-5">
        <h2 className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
          <IconBraces className="size-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span className="wrap-anywhere">{example.name}</span>
        </h2>
        {!embedded && <EmbedDialog id={id} item={item} />}
      </header>
      {variables.length > 0 && (
        <div className="flex flex-wrap items-end gap-4 border-b px-4 py-4 sm:px-5">
          {variables.map((name) => (
            <label
              key={name}
              htmlFor={`example-${item}-${name}`}
              className="flex min-w-0 flex-1 basis-48 flex-col gap-2 text-xs font-medium"
            >
              <span className="flex items-center gap-1.5 break-all text-muted-foreground">
                <IconVariable size={15} className="shrink-0" />
                {name}
              </span>
              <Input
                id={`example-${item}-${name}`}
                disabled={!ready}
                autoComplete="off"
                maxLength={400}
                placeholder="Try a sample value"
                value={values.get(name) ?? ''}
                onChange={(e) =>
                  setValues(new Map(values).set(name, e.target.value))
                }
              />
            </label>
          ))}
          {values.size > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setValues(new Map())}
            >
              Reset
            </Button>
          )}
        </div>
      )}
      <p className="whitespace-pre-wrap wrap-anywhere p-4 leading-7 text-[15px] sm:p-5">
        {example.body.split(variablePattern).map((part, i) =>
          i % 2 === 0 ? (
            part
          ) : (
            <mark
              // biome-ignore lint/suspicious/noArrayIndexKey: immutable source text with repeated variable names
              key={`${part}-${i}`}
              className="rounded bg-indigo-500/10 px-1 font-mono text-[0.9em] text-indigo-700 dark:text-indigo-300"
            >
              {values.get(part) || `\${${part}}`}
            </mark>
          ),
        )}
      </p>
      <footer className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
        <CopyButton
          value={body}
          label={values.size ? 'Copy preview' : 'Copy prompt'}
        />
        {embedded ? (
          showCredit && (
            <a
              href={fullLink}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-muted-foreground hover:underline"
            >
              View on Promptly
            </a>
          )
        ) : (
          <Button size="sm" asChild>
            <a href={`/sharing/copy/${id}/${item}`}>
              <IconFilePlus />
              Copy to workspace
            </a>
          </Button>
        )}
      </footer>
    </article>
  );
};
