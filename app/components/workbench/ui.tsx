import {
  IconArrowUpRight,
  IconCheck,
  IconCopy,
  IconDownload,
  IconLock,
} from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Textarea } from '~/components/ui/textarea';
import { cn } from '~/lib/utils';

export const ink = 'text-emerald-700 dark:text-emerald-400';
export const sub = 'text-sm leading-6 text-muted-foreground';
export const link =
  'font-medium underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground';
export const mono = 'font-mono text-xs tabular-nums';
export const panel =
  'min-w-0 overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs';
export const split = 'grid min-w-0 gap-4 lg:grid-cols-2';
export const row = 'flex flex-wrap items-center justify-between gap-3';
export const field = 'grid min-w-0 gap-2 text-sm font-medium';
export const heading = 'text-xl font-semibold tracking-tight';
export const section = 'mt-10 grid gap-4';
export const select =
  'h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-base font-normal shadow-xs focus-visible:outline-ring sm:text-sm';
export const Local = () => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
    <IconLock className="size-3.5" aria-hidden />
    Processed in this browser
  </span>
);

export const Panel = ({
  title,
  side,
  children,
  className,
}: {
  title: string;
  side?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cn(panel, className)}>
    <div className="flex min-h-13 flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2 sm:px-5">
      <h2 className="text-sm font-medium">{title}</h2>
      {side}
    </div>
    {children}
  </section>
);

export const Copy = ({
  text,
  label = 'Copy',
}: {
  text: string;
  label?: string;
}) => {
  const [last, setLast] = useState<{ ok: boolean; value: string } | null>(null);
  const done = last?.value === text;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setLast({ ok: true, value: text });
        } catch {
          setLast({ ok: false, value: text });
        }
      }}
    >
      {done && last?.ok ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
      <span aria-live="polite">
        {done ? (last?.ok ? 'Copied' : 'Select text manually') : label}
      </span>
    </Button>
  );
};

export const Download = ({
  text,
  name,
  label = 'Download',
}: {
  text: string;
  name: string;
  label?: string;
}) => (
  <Button
    size="sm"
    variant="outline"
    disabled={!text}
    onClick={() => {
      const el = document.createElement('a');
      el.download = name;
      const url = URL.createObjectURL(
        new Blob([text], { type: 'text/plain;charset=utf-8' }),
      );
      el.href = url;
      el.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}
  >
    <IconDownload aria-hidden />
    {label}
  </Button>
);

export const Code = ({
  title,
  text,
  name,
  error,
}: {
  title: string;
  text: string;
  name?: string;
  error?: string;
}) => (
  <Panel
    title={title}
    side={
      <div className="flex flex-wrap gap-2">
        {name && <Download text={text} name={name} />}
        <Copy text={text} />
      </div>
    }
  >
    {error ? (
      <p role="alert" className="p-5 text-sm text-destructive">
        {error}
      </p>
    ) : (
      <pre
        // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll long generated output.
        tabIndex={0}
        className="max-h-120 min-h-48 overflow-auto bg-muted/15 p-5 font-mono text-[13px] leading-6 wrap-anywhere whitespace-pre-wrap"
      >
        {text}
      </pre>
    )}
  </Panel>
);

export const Editor = ({
  label,
  value,
  onChange,
  placeholder,
  max = 24000,
  small = false,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  max?: number;
  small?: boolean;
}) => (
  <Textarea
    aria-label={label}
    placeholder={placeholder}
    value={value}
    maxLength={max}
    autoComplete="off"
    spellCheck={false}
    className={cn(
      'field-sizing-fixed resize-y rounded-none border-0 bg-transparent p-5 font-mono text-base leading-7 shadow-none focus-visible:ring-inset md:text-sm dark:bg-transparent',
      small ? 'h-36' : 'h-56',
    )}
    onChange={(e) => onChange(e.target.value)}
  />
);

export const Next = ({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) => (
  <aside className="mt-10 flex flex-wrap items-center justify-between gap-4 border-y py-6">
    <div className="max-w-xl">
      <h2 className="font-semibold tracking-tight">{title}</h2>
      <div className={cn(sub, 'mt-1')}>{children}</div>
    </div>
    <Button asChild variant="outline">
      <a href={href}>
        {action}
        <IconArrowUpRight aria-hidden />
      </a>
    </Button>
  </aside>
);
