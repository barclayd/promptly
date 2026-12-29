import { IconCheck } from '@tabler/icons-react';
import { cn } from '~/lib/utils';
import type { Review } from '~/lib/validations/sharing';

export const Replies = ({
  review,
  choose,
  selected,
}: {
  review: Pick<Review, 'a' | 'b'>;
  choose?: (value: 'A' | 'B') => void;
  selected?: 'A' | 'B';
}) => (
  <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
    {(['A', 'B'] as const).map((letter) => {
      const active = selected === letter;
      const text = (
        <>
          <span className="mb-4 flex items-center gap-2 text-sm font-medium">
            <span
              className={cn(
                'grid size-7 place-items-center rounded-md text-sm font-semibold',
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {letter}
            </span>{' '}
            Reply {letter}
            {choose && (
              <span
                className={cn(
                  'ml-auto grid size-5 place-items-center rounded-full border',
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-muted-foreground/50',
                )}
              >
                {active && (
                  <IconCheck aria-hidden="true" size={14} stroke={3} />
                )}
              </span>
            )}
          </span>
          <span className="block whitespace-pre-wrap wrap-anywhere text-[15px] leading-7">
            {letter === 'A' ? review.a : review.b}
          </span>
        </>
      );
      const base =
        'block h-full min-w-0 rounded-xl border bg-card p-5 text-left sm:p-6';
      return choose ? (
        <label
          key={letter}
          className={cn(
            base,
            'cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-ring',
            active
              ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500 dark:bg-indigo-950/30'
              : 'hover:border-muted-foreground/60',
          )}
        >
          <input
            type="radio"
            className="sr-only"
            name="choice"
            value={letter}
            checked={active}
            aria-label={`Reply ${letter}`}
            onChange={() => choose(letter)}
          />
          {text}
        </label>
      ) : (
        <div key={letter} className={base}>
          {text}
        </div>
      );
    })}
  </div>
);
