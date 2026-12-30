import { cn } from '~/lib/utils';
import { estimate, usd } from './cost';
import { aprilRates, decemberRates, januaryRates, rateSources } from './rates';
import { Download, heading, link, mono, row, section, sub } from './ui';

type Rate = (typeof aprilRates)[number];
const million = (rate: Rate) => estimate(1200, 300, 1_000_000, rate).total;
const csv = [
  'Rates,Model,Input USD per million,Output USD per million,Calls,Input tokens per call,Output tokens per call,Total USD',
  ...[
    { date: 'April 2026', rates: aprilRates },
    { date: '30 December 2026', rates: decemberRates },
    { date: 'January 2027 projection', rates: januaryRates },
  ].flatMap(({ date, rates }) =>
    rates.map((rate) =>
      [
        date,
        rate.displayName,
        rate.inputPrice,
        rate.outputPrice,
        1_000_000,
        1200,
        300,
        million(rate),
      ].join(','),
    ),
  ),
].join('\n');

const Cost = ({ rate }: { rate: Rate }) => (
  <td className={cn(mono, 'py-3 pl-2 text-right')}>
    {usd(million(rate))}
    <span className="mt-1 block text-muted-foreground">
      {rate.inputPrice.toFixed(2)} / {rate.outputPrice.toFixed(2)}
    </span>
  </td>
);

export const RateComparison = () => (
  <section id="rates" className={cn(section, 'scroll-mt-24')}>
    <div className={row}>
      <h2 className={heading}>What changed since April?</h2>
      <Download
        name="prompt-rates-2026-12-30.csv"
        text={csv}
        label="Download rates"
      />
    </div>
    <p>
      On 1 December 2026,{' '}
      <a className={link} href={rateSources.routing}>
        Google switched two Gemini endpoints
      </a>
      . Requests for Gemini 2.5 Pro now use 3.8 Flash. For a million emails that
      brings the estimate from $4,500 to $2,025 in December. Requests for 2.5
      Flash now use{' '}
      <a className={link} href={rateSources.flashLite}>
        3.5 Flash-Lite
      </a>{' '}
      at the same text rates.
    </p>
    <table className="w-full text-sm leading-5">
      <caption className={cn(sub, 'pb-4 text-left')}>
        Fixed at 1,200 input and 300 billed output tokens per email. Each total
        shows the input / output rates below it in USD per million tokens.
      </caption>
      <thead className="border-b text-right text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="pb-2 text-left font-medium">
            Model
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            Apr 2026
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            30 Dec 2026
          </th>
        </tr>
      </thead>
      <tbody className="divide-y border-b">
        {aprilRates.map((previous, index) => {
          const current = decemberRates[index];
          return (
            <tr key={previous.id}>
              <th scope="row" className="py-3 text-left font-medium">
                {current.displayName}
                {previous.id !== current.id && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Was {previous.displayName}
                  </span>
                )}
              </th>
              <Cost rate={previous} />
              <Cost rate={current} />
            </tr>
          );
        })}
      </tbody>
    </table>
    <p>
      <strong>Planning for January?</strong> Google lists{' '}
      <a className={link} href={rateSources.gemini}>
        3.8 Flash at $1.50 input and $7.50 output
      </a>{' '}
      from 1 January 2027. That puts the same workload at $4,050. Try the{' '}
      <a className={link} href="/tools/model-cost-comparison">
        January projection
      </a>{' '}
      with your own volumes. It holds the other five rates fixed.
    </p>
    <p className={sub}>
      We checked standard API prices on 30 December 2026. A model switch can
      change token counts and reply quality. These estimates hold token counts
      constant and include any billed thinking tokens in the output allowance.
    </p>
  </section>
);
