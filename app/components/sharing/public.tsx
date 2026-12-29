import { IconArrowUpRight, IconCheck, IconCopy } from '@tabler/icons-react';
import { useState } from 'react';
import { Button } from '~/components/ui/button';

export const PublicHeader = ({ review = false }: { review?: boolean }) => (
  <header className="border-b">
    <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
      <a
        href="https://promptlycms.com"
        className="flex items-center gap-2 text-lg font-semibold tracking-tight"
      >
        <img
          width={28}
          height={28}
          className="dark:hidden"
          alt=""
          src="https://images.keepfre.sh/app/icons/promptly/promptly-light_64x64.webp"
        />
        <img
          width={28}
          height={28}
          className="hidden dark:block"
          alt=""
          src="https://images.keepfre.sh/app/icons/promptly/promptly_64x_64.webp"
        />
        Promptly
      </a>
      {review ? (
        <span className="text-sm text-muted-foreground">Private review</span>
      ) : (
        <Button asChild variant="outline" size="sm">
          <a href="/sharing">
            My workspace <IconArrowUpRight />
          </a>
        </Button>
      )}
    </div>
  </header>
);

export const CopyButton = ({
  value,
  label,
}: {
  value: string;
  label: string;
}) => {
  const [status, setStatus] = useState<{ value: string; ok: boolean } | null>(
    null,
  );
  const copied = status?.value === value && status.ok;
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus({ value, ok: true });
    } catch {
      setStatus({ value, ok: false });
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={handleCopy}
        aria-live="polite"
      >
        {copied ? <IconCheck /> : <IconCopy />}
        {copied ? 'Copied' : label}
      </Button>
      {status?.value === value && !status.ok && (
        <span role="status" className="text-sm text-muted-foreground">
          Select the text and copy it manually.
        </span>
      )}
    </div>
  );
};

// ICU date separators differ between WebKit and Workers, even in en-GB.
export const expires = (time: number) => {
  const date = new Date(time);
  const month = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ][date.getUTCMonth()];
  return `${date.getUTCDate()} ${month} at ${date.toISOString().slice(11, 16)} UTC`;
};
