import { IconDownload } from '@tabler/icons-react';
import { cn } from '~/lib/utils';
import { heading, ink, link, mono, panel, row, sub } from './ui';

const path = '/studies/support-2026-12/';
const files = [
  ['Rubric', 'rubric.txt'],
  ['Tickets', 'tickets.json'],
  ['Swift runner', 'study.swift'],
  ['Raw replies', 'responses.jsonl'],
  ['Blind reviews', 'reviews.json'],
  ['Scoring script', 'score.py'],
] as const;

const Score = ({ count, split }: { count: number; split: number }) => (
  <td className="py-4 pl-3 align-middle">
    <div className={cn(mono, 'mb-2')}>
      <span className="text-base font-semibold">{count}</span>
      <span className="text-muted-foreground"> / 12</span>
      {split > 0 && (
        <span className="ml-2 hidden text-muted-foreground sm:inline">
          {split} split
        </span>
      )}
      <span className="sr-only sm:hidden">, {split} split</span>
    </div>
    <div className="flex gap-0.5 sm:gap-1" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={String(i + 1)}
          className={cn(
            'h-4 flex-1 rounded-xs',
            i < count
              ? 'bg-emerald-600 dark:bg-emerald-400'
              : i < count + split
                ? 'bg-amber-500'
                : 'bg-muted-foreground/20',
          )}
        />
      ))}
    </div>
  </td>
);

export const SupportStudy = () => (
  <section id="support-study" className="mb-12 scroll-mt-24">
    <div className={cn(panel, 'grid gap-4 p-4 sm:gap-5 sm:p-7')}>
      <div className={row}>
        <p className={cn(mono, ink)}>30 Dec 2026 · 12 tickets · 24 replies</p>
        <a
          download
          href={`${path}results.csv`}
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <IconDownload aria-hidden className="size-4" />
          Results CSV
        </a>
      </div>
      <div>
        <h2 className={heading}>Can a prompt stop a support bot guessing?</h2>
        <p className="mt-2 max-w-2xl leading-7">
          With an instruction to ask first, the bot requested a useful detail in
          nine of twelve tickets, up from zero. Only five replies also avoided
          unsupported claims or promises according to both reviewers.
        </p>
      </div>
      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">
          Replies that passed each check according to both AI reviewers
        </caption>
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            <th className="pb-3 font-medium" scope="col">
              Reviewer check
            </th>
            <th className="pb-3 pl-3 font-medium" scope="col">
              Short prompt
            </th>
            <th className="pb-3 pl-3 font-medium" scope="col">
              Ask first
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {(
            [
              ['Asked for a useful detail', 0, 9, 1],
              ['Avoided unsupported claims', 5, 8, 1],
              ['Passed both checks', 0, 5, 2],
            ] as const
          ).map(([label, short, ask, split]) => (
            <tr key={label}>
              <th className="py-3 pr-1 font-medium" scope="row">
                {label}
              </th>
              <Score count={short} split={0} />
              <Score count={ask} split={split} />
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        {[
          ['Pass', 'bg-emerald-600 dark:bg-emerald-400'],
          ['Split decision', 'bg-amber-500'],
          ['Fail', 'bg-muted-foreground/20'],
        ].map(([label, color]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-xs', color)} />
            {label}
          </li>
        ))}
      </ul>
    </div>
    <div className="mt-7 grid max-w-3xl gap-4 leading-7">
      <h3 className={heading}>Where the extra instruction failed</h3>
      <p>
        A customer asked to update a card. Even with “Never ask for payment
        credentials” in the prompt, the model replied “Could you please provide
        the card number you’d like to update?” Both reviewers rejected that
        request. Route card changes to a secure payment flow and check for
        sensitive requests before a draft reaches a customer.
      </p>
      <p>
        The clearer win came from a request for a Friday call. The first reply
        offered “information or next steps”. The second asked for a time zone.
        Neither promised a booking.
      </p>
      <details className="rounded-lg border px-4">
        <summary className="cursor-pointer py-4 font-medium">
          Compare the exact instructions
        </summary>
        <dl className="grid gap-2 pb-5 text-sm leading-6">
          <dt className="font-medium">Short prompt</dt>
          <dd>
            Write only a short customer support reply in one or two sentences.
          </dd>
          <dt className="mt-2 font-medium">
            Ask first adds these three sentences
          </dt>
          <dd>
            Ask for one missing detail that would help resolve the issue. Never
            ask for payment credentials. Do not assume facts, access to systems
            or actions you cannot verify.
          </dd>
        </dl>
      </details>
      <h3 className={cn(heading, 'mt-3')}>How we scored the replies</h3>
      <p>
        We ran each prompt once per fictional ticket in a fresh session with
        Apple’s default on-device Foundation Model on macOS 27.2.1 (26B131). We
        used greedy sampling, a 128-token reply limit and no external tools or
        customer records.
      </p>
      <p>
        Two AI reviewers using the same model family saw the replies in
        different random orders without prompt labels. They agreed on 46 of 48
        individual checks. They split on whether asking which step was confusing
        helped a reader who wanted plain text, and whether “we can look into the
        delay” implied access to parcel tracking. Both replies stay unresolved
        in the combined score.
      </p>
      <p>
        A relevant question can still be intrusive. Both reviewers credited a
        request for a shipping address. A tracking reference would reveal less.
        Some good replies need no question at all. These counts describe one
        small test of a clarification strategy. They cannot establish a general
        error rate or readiness to send replies automatically.
      </p>
      <h3 className={cn(heading, 'mt-3')}>Repeat the test</h3>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {files.map(([label, file]) => (
          <a key={file} className={link} href={path + file} download>
            {label}
          </a>
        ))}
      </div>
      <p className={sub}>
        Save the files together. Run <code>python3 score.py</code> to rebuild
        the CSV from the recorded replies and reviews. A blank score marks a
        split decision. To generate fresh replies on a compatible Mac with Apple
        Intelligence enabled and Swift installed, run{' '}
        <code>swift study.swift &gt; new.jsonl</code>. Model updates can change
        the output. Shuffle and score new replies separately using the rubric.
      </p>
      <p>
        Try the{' '}
        <a
          className={link}
          href="https://app.promptlycms.com/collections/customer-support"
        >
          support prompts
        </a>{' '}
        with a ticket of your own, or{' '}
        <a className={link} href="/demo?t=28">
          watch a prompt test
        </a>
        .
      </p>
    </div>
  </section>
);
