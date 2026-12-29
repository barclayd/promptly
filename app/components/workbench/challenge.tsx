import { IconArrowRight, IconCheck, IconShare } from '@tabler/icons-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '~/components/ui/button';
import {
  instruction as prefix,
  roundIndex,
  rounds,
  weekIndex,
} from '~/lib/reply-challenge';
import { countTokens } from '~/lib/token-counter';
import { cn } from '~/lib/utils';
import { estimate, presets, usd } from './cost';
import { ink, link, mono, panel, row, split, sub } from './ui';

const listen = (fn: () => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};
const activeRound = () => {
  const n = Number(location.hash.match(/^#case-(\d+)$/)?.[1]);
  return Number.isInteger(n) && n >= 1 && n <= rounds.length
    ? n - 1
    : roundIndex(weekIndex(Date.now()));
};
const Case = ({ i }: { i: number }) => {
  const [topic, request, a, b, pa, pb, note] = rounds[i];
  const [choice, pick] = useState('');
  const [shared, share] = useState('');
  const [vote, state] = useState<'ready' | 'sending' | 'done' | 'failed'>(
    'ready',
  );
  const cast = async () => {
    if (!choice || vote === 'sending' || vote === 'done') return;
    state('sending');
    try {
      const r = await fetch(
        `https://app.promptlycms.com/api/challenge/${i}/${choice}`,
        { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer' },
      );
      state(r.status === 204 ? 'done' : 'failed');
    } catch {
      state('failed');
    }
  };
  return (
    <div className="grid gap-5">
      <div className={cn(row, 'text-sm')}>
        <span className={mono}>
          Case {String(i + 1).padStart(2, '0')} / {topic}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                `https://promptlycms.com/challenge#case-${i + 1}`,
              );
              share('Link copied');
            } catch {
              share('Clipboard unavailable');
            }
          }}
        >
          <IconShare aria-hidden />
          {shared || 'Share this case'}
        </Button>
      </div>
      <blockquote className="border-y py-8 text-balance text-2xl leading-snug font-medium tracking-tight sm:text-3xl">
        “{request}”
      </blockquote>
      <div className={split}>
        {[a, b].map((response, n) => {
          const id = n ? 'B' : 'A';
          const active = choice === id;
          const instruction = prefix + (n ? pb : pa);
          const estimateCost = estimate(
            countTokens(`${instruction} ${request}`, presets[0].id),
            countTokens(response, presets[0].id),
            1000,
            presets[0],
          );
          return (
            <div
              className={cn(
                panel,
                'flex flex-col p-5 sm:p-6',
                active && 'border-emerald-600 ring-1 ring-emerald-600',
              )}
              key={id}
            >
              <h2 className={cn(mono, 'mb-5 flex items-center gap-2')}>
                Reply {id}
                {active && (
                  <IconCheck aria-hidden className={cn('size-4', ink)} />
                )}
              </h2>
              <p className="grow leading-7 whitespace-pre-line">{response}</p>
              {!choice ? (
                <Button
                  className="mt-7"
                  variant="outline"
                  onClick={() => pick(id)}
                >
                  Choose {id}
                </Button>
              ) : (
                <div className="mt-5 grid gap-2 border-t pt-4">
                  <p className={mono}>Instruction</p>
                  <p className="text-sm leading-6">{instruction}</p>
                  <p className={sub}>
                    {usd(estimateCost.total)} / 1,000 replies
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!choice && (
        <Button
          variant="ghost"
          className="justify-self-center"
          onClick={() => pick('C')}
        >
          Neither reply is ready
        </Button>
      )}
      {choice && (
        <div aria-live="polite" className="grid gap-3">
          <p className="font-semibold">
            {choice === 'C' ? 'You chose neither.' : `You picked ${choice}.`}{' '}
            {note}
          </p>
          <p className={sub}>
            Apple’s on-device model on macOS 27.2.1, greedy sampling, 128
            response tokens maximum. The price above models the same text using
            approximate token counts and GPT-5.4 Mini rates from our{' '}
            <a className={link} href="/tools/prompt-cost-calculator">
              calculator
            </a>
            . The local experiment had no API charges.{' '}
            <a className={link} href="/research#experiment">
              See the experiment
            </a>
            .
          </p>
          <div className={row}>
            <Button
              variant="outline"
              disabled={vote === 'sending' || vote === 'done'}
              onClick={cast}
            >
              {vote === 'done'
                ? 'Vote counted'
                : vote === 'sending'
                  ? 'Submitting…'
                  : vote === 'failed'
                    ? 'Retry vote'
                    : 'Submit anonymous vote'}
            </Button>
            <Button asChild>
              <a href={`#case-${roundIndex(i + 1) + 1}`}>
                Next case
                <IconArrowRight aria-hidden />
              </a>
            </Button>
          </div>
          <p className={sub}>
            Choosing is private. Submitting adds one to the tally for the case
            and reply. One person may cast multiple votes.
          </p>
        </div>
      )}
    </div>
  );
};
export const Challenge = () => {
  const i = useSyncExternalStore(listen, activeRound, () => 0);
  return (
    <div className="relative">
      {rounds.map(([topic], index) => (
        <span
          key={topic}
          aria-hidden
          id={`case-${index + 1}`}
          className="absolute top-0 scroll-mt-24"
        />
      ))}
      <Case i={i} key={i} />
      <p className={cn(sub, 'mt-7 border-t pt-5')}>
        These are unverified AI replies to fictional requests.{' '}
        <a
          className={link}
          href="https://app.promptlycms.com/api/challenge/feed.xml"
        >
          Follow the weekly challenge via RSS
        </a>
        .
      </p>
    </div>
  );
};
