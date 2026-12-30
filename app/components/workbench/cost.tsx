import { IconArrowRight, IconCheck, IconRestore } from '@tabler/icons-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { calculateTokenCost } from '~/lib/model-pricing';
import { countTokens } from '~/lib/token-counter';
import { cn } from '~/lib/utils';
import { aprilRates, decemberRates, januaryRates, rateSources } from './rates';
import {
  Download,
  Editor,
  field,
  ink,
  link,
  mono,
  Panel,
  panel,
  row,
  select,
  sub,
} from './ui';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
export const usd = (value: number) =>
  value > 0 && value < 0.0000001
    ? '<$0.0000001'
    : value > 0 && value < 0.01
      ? `$${value.toFixed(7).replace(/0+$/, '')}`
      : money.format(value);
export const presets = aprilRates;
export const estimate = (
  input: number,
  output: number,
  calls: number,
  model: { inputPrice: number; outputPrice: number },
) => {
  const incoming = calculateTokenCost(input, model.inputPrice) * calls;
  const outgoing = calculateTokenCost(output, model.outputPrice) * calls;
  return { incoming, outgoing, total: incoming + outgoing };
};

export const PriceNote = ({ date }: { date?: string }) => (
  <p className={sub}>
    The {date ?? 'April 2026 study'} uses standard text rates in USD per million
    tokens. No cache discounts, batch pricing, long-context premiums, tools or
    retries. Check current{' '}
    <a className={link} href={rateSources.gpt}>
      GPT-5.4
    </a>
    ,{' '}
    <a className={link} href={rateSources.mini}>
      GPT-5.4 Mini
    </a>
    ,{' '}
    <a className={link} href={rateSources.claude}>
      Anthropic
    </a>{' '}
    or{' '}
    <a className={link} href={rateSources.gemini}>
      Google
    </a>{' '}
    rates before budgeting.{' '}
    <a className={link} href={date ? '/research#rates' : '#rates'}>
      See how Gemini pricing changed
    </a>
    .
  </p>
);

const Quantity = ({
  label,
  value,
  change,
  rate = false,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  rate?: boolean;
}) => (
  <label htmlFor={label.replaceAll(' ', '-')} className={field}>
    {label}
    <Input
      id={label.replaceAll(' ', '-')}
      type="number"
      inputMode={rate ? 'decimal' : 'numeric'}
      min={0}
      max={rate ? 100000 : 1000000000}
      step={rate ? 'any' : 1}
      value={value}
      onChange={(e) => change(e.target.value)}
      required
      className="h-10 tabular-nums invalid:border-destructive"
    />
  </label>
);

const Meter = ({ share }: { share: number }) => (
  <div className="flex h-7 gap-0.5 overflow-hidden rounded-sm" aria-hidden>
    {Array.from({ length: 60 }, (_, i) => (
      <span
        key={String(i)}
        className={cn(
          'flex-1 rounded-[1px] transition-colors',
          share < 0
            ? 'bg-muted'
            : i < Math.round(share * 60)
              ? 'bg-emerald-500'
              : 'bg-indigo-500',
        )}
      />
    ))}
  </div>
);

// The static export can outlive Google's introductory price.
const onFocus = (refresh: () => void) => {
  window.addEventListener('focus', refresh);
  return () => window.removeEventListener('focus', refresh);
};
const afterPromotion = () => Date.now() >= Date.UTC(2027, 0, 1);

export const CostTool = ({ compare = false }: { compare?: boolean }) => {
  const current = useSyncExternalStore(onFocus, afterPromotion, () => false);
  const [override, setOverride] = useState<boolean | null>(null);
  const january = override ?? current;
  const rates = january ? januaryRates : decemberRates;
  const date = january
    ? 'January 2027 projection'
    : '30 December 2026 snapshot';
  const [selected, choose] = useState(rates[0].id);
  const model = rates.find((m) => m.id === selected);
  const [input, setInput] = useState('1200');
  const [output, setOutput] = useState('300');
  const [calls, setCalls] = useState('50000');
  const [priceIn, rateIn] = useState('1');
  const [priceOut, rateOut] = useState('5');
  const [prompt, setPrompt] = useState('');
  const validNumber = (s: string) =>
    s.trim() !== '' && +s >= 0 && Number.isInteger(+s) && +s <= 1e9;
  const valid =
    [input, output, calls].every(validNumber) &&
    (!!model ||
      [priceIn, priceOut].every(
        (s) => s.trim() !== '' && +s >= 0 && +s <= 1e5,
      ));
  const base = model ?? {
    displayName: 'Custom rates',
    inputPrice: +priceIn,
    outputPrice: +priceOut,
  };
  const result = estimate(+input, +output, +calls, base);
  const rows = [...rates, ...(model ? [] : [base])]
    .map((m) => ({ ...m, ...estimate(+input, +output, +calls, m) }))
    .sort((a, b) => a.total - b.total);
  const max = rows.at(-1)?.total || 1;
  const csv = [
    'Model,Input tokens per request,Output tokens per request,Monthly requests,Input USD per million,Output USD per million,Monthly USD,Rate schedule',
    ...rows.map((r) =>
      [
        r.displayName,
        Number(input),
        Number(output),
        Number(calls),
        r.inputPrice,
        r.outputPrice,
        +r.total.toFixed(8),
        'id' in r ? date : 'Custom',
      ].join(','),
    ),
  ].join('\n');
  const restore = () => {
    choose(decemberRates[0].id);
    setOverride(null);
    setInput('1200');
    setOutput('300');
    setCalls('50000');
    rateIn('1');
    rateOut('5');
    setPrompt('');
  };
  const chart = (
    <Panel
      title="Monthly cost by model"
      side={
        <Download name="model-costs.csv" label="CSV" text={valid ? csv : ''} />
      }
    >
      <div className="grid gap-4 p-5 sm:p-6">
        {valid ? (
          rows.map((r) => (
            <div key={r.displayName}>
              <div className={cn(row, 'mb-1.5 text-sm')}>
                <span className="flex items-center gap-2">
                  {r.displayName}
                  {r.displayName === base.displayName && (
                    <IconCheck
                      aria-label="Selected"
                      className={cn(ink, 'size-4')}
                    />
                  )}
                </span>
                <span className={mono}>{usd(r.total)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-sm bg-muted">
                <div
                  className={cn(
                    'h-full rounded-sm motion-safe:transition-[width]',
                    r.displayName === base.displayName
                      ? 'bg-emerald-500'
                      : 'bg-foreground/55',
                  )}
                  style={{ width: `${(100 * r.total) / max}%` }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-destructive">
            Enter valid quantities to compare rates.
          </p>
        )}
      </div>
    </Panel>
  );
  return (
    <div className="grid gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
        <Panel
          title="Usage"
          side={
            <Button variant="ghost" size="sm" onClick={restore}>
              <IconRestore aria-hidden />
              Reset
            </Button>
          }
        >
          <div className="grid gap-5 p-5">
            <label className={field}>
              Model
              <select
                className={select}
                value={selected}
                onChange={(e) => choose(e.target.value)}
              >
                {rates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
                <option value="custom">Custom rates</option>
              </select>
            </label>
            <div className="grid gap-2">
              <label className={field}>
                Preset rates
                <select
                  className={select}
                  value={january ? 'jan' : 'dec'}
                  onChange={(e) => setOverride(e.target.value === 'jan')}
                >
                  <option value="dec">30 December 2026</option>
                  <option value="jan">January 2027 projection</option>
                </select>
              </label>
              <p className="text-xs leading-5 text-muted-foreground">
                Google’s{' '}
                <a href={rateSources.gemini} className={link}>
                  Gemini 3.8 Flash rates
                </a>{' '}
                double on 1 January 2027. The projection holds other rates
                fixed.
              </p>
            </div>
            {!model && (
              <div className="grid grid-cols-2 gap-3">
                <Quantity
                  rate
                  label="Input $ / 1M"
                  value={priceIn}
                  change={rateIn}
                />
                <Quantity
                  rate
                  label="Output $ / 1M"
                  value={priceOut}
                  change={rateOut}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Quantity label="Input tokens" value={input} change={setInput} />
              <Quantity
                label="Output tokens"
                value={output}
                change={setOutput}
              />
            </div>
            <details className="-mt-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Estimate input from text
              </summary>
              <div className="my-3 overflow-hidden rounded-md border">
                <Editor
                  small
                  label="Prompt to estimate"
                  value={prompt}
                  onChange={setPrompt}
                  placeholder="Paste a sample prompt…"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={!prompt}
                onClick={() =>
                  setInput(String(countTokens(prompt, model?.id ?? 'gpt-5.4')))
                }
              >
                Use ~{countTokens(prompt, model?.id ?? 'gpt-5.4')} tokens
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Approximation by character count. Check real usage for code and
                multilingual text.
              </p>
            </details>
            <Quantity
              label="Requests per month"
              value={calls}
              change={setCalls}
            />
            <div className="flex flex-wrap gap-2">
              {[1000, 10000, 50000, 1000000].map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant={+calls === n ? 'default' : 'outline'}
                  aria-pressed={+calls === n}
                  onClick={() => setCalls(String(n))}
                >
                  {n === 1e6 ? '1M' : `${n / 1000}k`}
                </Button>
              ))}
            </div>
            {!valid && (
              <p role="alert" className="text-sm text-destructive">
                Use whole quantities from 0 to 1 billion and rates from $0 to
                $100,000.
              </p>
            )}
          </div>
        </Panel>
        {compare ? (
          chart
        ) : (
          <div className={cn(panel, 'p-6 sm:p-8')}>
            <div className={row}>
              <span className={sub}>Estimated monthly cost</span>
              <span className={mono}>USD</span>
            </div>
            <output className="mt-2 block text-[clamp(1.75rem,4vw,3.25rem)] leading-tight font-semibold tracking-tighter tabular-nums wrap-anywhere">
              {valid ? usd(result.total) : '—'}
            </output>
            <p className={cn(sub, 'mb-8 mt-2')}>
              {valid ? usd(estimate(+input, +output, 1, base).total) : '—'} per
              request · {base.displayName}
            </p>
            <Meter
              share={
                valid && result.total > 0 ? result.incoming / result.total : -1
              }
            />
            <dl className="mt-5 divide-y">
              {(['Input', 'Output'] as const).map((label, i) => (
                <div key={label} className={cn(row, 'py-3 text-sm')}>
                  <dt className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'size-2.5 rounded-xs',
                        i ? 'bg-indigo-500' : 'bg-emerald-500',
                      )}
                    />
                    {label}
                    <span className="text-xs text-muted-foreground">
                      {valid
                        ? usd(i ? base.outputPrice : base.inputPrice)
                        : '—'}{' '}
                      / 1M
                    </span>
                  </dt>
                  <dd className={mono}>
                    {valid ? usd(i ? result.outgoing : result.incoming) : '—'}
                  </dd>
                </div>
              ))}
            </dl>
            <a
              className="mt-3 flex items-center gap-2 text-sm font-medium hover:underline"
              href="/research"
            >
              See the million-email experiment{' '}
              <IconArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        )}
      </div>
      {!compare && chart}
      <PriceNote date={date} />
    </div>
  );
};
