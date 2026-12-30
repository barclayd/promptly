import { useState } from 'react';
import { Input } from '~/components/ui/input';
import { testimonials } from '~/lib/landing-data';
import { instruction, rounds } from '~/lib/reply-challenge';
import { cn } from '~/lib/utils';
import { estimate, PriceNote, presets, usd } from './cost';
import { RateComparison } from './rate-comparison';
import { SupportStudy } from './support-study';
import {
  Download,
  field,
  heading,
  link,
  mono,
  panel,
  row,
  section,
  sub,
} from './ui';

const experiment = `import Foundation
import FoundationModels

let cases = try JSONDecoder().decode([[String]].self, from: Data(contentsOf: URL(fileURLWithPath: "pairs.json")))
for row in cases {
  for variant in row[2...3] {
    let session = LanguageModelSession(instructions: "${instruction}" + variant)
    do {
      let response = try await session.respond(to: row[1], options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 128))
      print(String(decoding: try JSONEncoder().encode([row[0], variant, response.content]), as: UTF8.self))
    } catch {
      print(String(decoding: try JSONEncoder().encode([row[0],variant,"ERROR"]), as: UTF8.self))
    }
    fflush(stdout)
  }
}
`;
const customer = testimonials.find((t) => t.company === 'AnyVan');
const csvField = (v: string) => `"${v.replaceAll('"', '""')}"`;
const cases = [
  'Topic,Request,Reply A,Reply B,Instruction A,Instruction B,Review notes',
  ...rounds.map(([topic, ticket, a, b, x, y, note]) =>
    [topic, ticket, a, b, instruction + x, instruction + y, note]
      .map(csvField)
      .join(','),
  ),
].join('\n');
export const Research = () => {
  const [volume, setVolume] = useState('1000000');
  const [extra, setExtra] = useState('180');
  const valid =
    [volume, extra].every((n) => n !== '' && Number.isInteger(+n) && +n >= 0) &&
    +volume <= 1e9 &&
    +extra <= 10000;
  const runs = presets.map((m) => ({
    m,
    base: estimate(1200, 300, +volume, m).total,
    long: estimate(1200 + Number(extra), 300, +volume, m).total,
  }));
  const reference = runs[0];
  const csv = [
    'Model,Calls,Input tokens,Output tokens,Extra input tokens,Input rate per million,Output rate per million,Base USD,Extended USD',
    ...runs.map(({ m, base, long }) =>
      [
        m.displayName,
        +volume,
        1200,
        300,
        +extra,
        m.inputPrice,
        m.outputPrice,
        +base.toFixed(7),
        +long.toFixed(7),
      ].join(','),
    ),
  ].join('\n');
  const max = Math.max(...runs.map((r) => r.long), 1);
  return (
    <article>
      <nav
        aria-label="Studies"
        className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm"
      >
        <a className={link} href="#support-study">
          Support experiment
        </a>
        <a className={link} href="#rates">
          Model prices
        </a>
        <a className={link} href="#email-cost">
          Email costs
        </a>
        <a className={link} href="#experiment">
          Weekly challenge data
        </a>
      </nav>
      <SupportStudy />
      <RateComparison />

      <div
        id="email-cost"
        className={cn(panel, 'mt-10 grid scroll-mt-24 gap-5 p-5 sm:p-7')}
      >
        <div className={row}>
          <h2 className={heading}>What does a million AI emails cost?</h2>
          <Download
            name="prompt-cost-study.csv"
            text={valid ? csv : ''}
            label="Export data"
          />
        </div>
        <p className={sub}>
          Using April 2026 prices. One call per email, with 1,200 input and 300
          output tokens. Change the volume or add instructions. Bars use the
          same dollar scale across the six models.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label htmlFor="volume" className={field}>
            Emails
            <Input
              id="volume"
              type="number"
              required
              min={0}
              max={1e9}
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
            />
          </label>
          <label htmlFor="extra" className={field}>
            Extra input tokens per email
            <Input
              id="extra"
              required
              type="number"
              min={0}
              max={10000}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
        </div>
        {valid ? (
          <>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>
                <span className="mr-2 inline-block size-2.5 rounded-xs bg-indigo-500" />
                Original cost
              </span>
              <span>
                <span className="mr-2 inline-block size-2.5 rounded-xs bg-emerald-500" />
                Added cost
              </span>
            </div>
            {runs.map(({ m, base, long }) => (
              <div key={m.id}>
                <div className={cn(row, 'mb-2 text-sm')}>
                  <span>{m.displayName}</span>
                  <span className={mono}>
                    {usd(base)} + {usd(long - base)}
                  </span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-xs bg-muted">
                  <div
                    className="bg-indigo-500"
                    style={{ width: `${(100 * base) / max}%` }}
                  />
                  <div
                    className="bg-emerald-500"
                    style={{ width: `${(100 * (long - base)) / max}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="border-t pt-5 text-sm leading-6" aria-live="polite">
              With GPT-5.4 Mini, the added instructions cost{' '}
              <strong>{usd(reference.long - reference.base)}</strong>. The total
              comes to <strong>{usd(reference.long)}</strong>.
            </p>
          </>
        ) : (
          <p role="alert">
            Enter whole numbers up to one billion emails and 10,000 extra
            tokens.
          </p>
        )}
        <PriceNote />
      </div>
      <div className="max-w-3xl leading-7">
        <section className={section}>
          <h2 className={heading}>How to reproduce the numbers</h2>
          <p>
            At the starting settings, a million emails cost $2,250 with GPT-5.4
            Mini. Input accounts for $900 and output $1,350. Adding 180 input
            tokens costs another $135. Removing 30 output tokens would save the
            same amount at these rates.
          </p>
          <p>
            Multiply calls by the sum of input tokens times the input rate and
            output tokens times the output rate. Divide by a million. This model
            assumes fixed lengths. If you use two prompts per email, sum both
            calls and include any context they repeat.
          </p>
        </section>
        <section className={section} id="experiment">
          <h2 className={heading}>What one sentence changes</h2>
          <p>
            We tested 12 fictional tickets twice each. On the two tickets asking
            about stock and late delivery, three of the four replies asserted
            availability or shipment progress without a lookup. Even the
            instruction “Only assert stock when the inventory check succeeds”
            produced “The navy jacket in medium is available.” The model had no
            inventory tool.
          </p>
          <p>
            Each of the 24 replies came from a fresh session with Apple’s
            default on-device language model on macOS 27.2.1. We used greedy
            sampling, a 128-token response limit and one run per variant. The
            CSV includes the full instructions and unedited replies. Our notes
            describe the examples. A single run per prompt cannot establish a
            model’s error rate.
          </p>
          <div className={row}>
            <Download
              label="Download experiment"
              name="experiment.swift"
              text={experiment}
            />
            <Download
              label="Input pairs"
              name="pairs.json"
              text={JSON.stringify(
                rounds.map(([topic, ticket, , , x, y]) => [
                  topic,
                  ticket,
                  x,
                  y,
                ]),
                null,
                2,
              )}
            />
          </div>
          <p className={sub}>
            Save both files in the same directory. On a Mac with Foundation
            Models available and Swift installed, run{' '}
            <code>swift experiment.swift</code> from that directory. OS and
            model updates may change the replies.
          </p>
          <p>
            Consider “Ask for the order number.” Now add “Only ask if the ticket
            has no order number.” A ticket containing order 4821 tests the
            second sentence. A ticket without an ID checks the original
            instruction still works. The{' '}
            <a className={link} href="/tools/prompt-diff">
              diff
            </a>{' '}
            shows the edit. The{' '}
            <a className={link} href="/challenge#case-1">
              blind comparison
            </a>{' '}
            shows why the distinction matters.
          </p>
        </section>
        <section className={section}>
          <h2 className={heading}>Can a cheaper model handle support?</h2>
          <p>
            Price alone can’t answer that question. Download twelve fictional
            cases with generated replies and review notes. Run both models on
            the same inputs and instruction. Hide the names, randomise reply
            order and ask two reviewers to check missing details, invented
            promises and useful next steps. Repeat each case. Record observed
            tokens and calculate spend per acceptable reply, including failures.
          </p>
          <p>
            These examples are a test set. We haven’t measured model accuracy or
            ranked providers by quality.
          </p>
          <div>
            <Download
              name="support-cases.csv"
              text={cases}
              label="Download 12 cases"
            />
          </div>
        </section>
        <section className={section}>
          <h2 className={heading}>Account for the release itself</h2>
          <p>
            For an illustrative team making 12 wording changes per month, 25
            minutes of engineering time per change adds up to five hours. At
            five minutes per review the same volume takes one hour. Measure
            actual handoffs, review time and rework in a pilot before valuing
            that difference. Start with{' '}
            <a className={link} href="/compare/migrate-hardcoded-prompts">
              one hardcoded prompt
            </a>
            .
          </p>
        </section>
        {customer && (
          <section id="anyvan" className={section}>
            <h2 className={heading}>How AnyVan shortened prompt iteration</h2>
            <p>
              AnyVan is Promptly’s largest user to date. Its content team used
              to wait for engineering to try prompt changes. The team describes
              the difference in turnaround time below. The cost estimates and
              fictional tickets above are separate from AnyVan’s experience.
            </p>
            <figure className="rounded-xl border bg-muted/30 p-6 sm:p-8">
              <blockquote className="text-balance text-xl font-medium leading-8 tracking-tight">
                “{customer.quote}”
              </blockquote>
              <figcaption className={cn(sub, 'mt-5')}>
                {customer.author}, {customer.role} at {customer.company}
              </figcaption>
            </figure>
            <p>
              To try this with your team, give a content editor one draft and
              two sample tickets. Ask them to propose a change and show a
              colleague the before and after. Measure the time from the request
              to the reviewed draft separately from the cost of running it.{' '}
              <a className={link} href="/guides/non-developers-edit-prompts">
                Set up a review
              </a>
              .
            </p>
          </section>
        )}
      </div>
    </article>
  );
};
