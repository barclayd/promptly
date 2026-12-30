import {
  IconArrowRight,
  IconBuildingStore,
  IconFileDescription,
  IconHeadset,
  IconMail,
  IconPencil,
  IconUsers,
} from '@tabler/icons-react';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import { Code, heading, ink, link, mono, panel, row, section, sub } from './ui';

const apps = [
  [
    'support',
    'Support assistant',
    'Ask for missing details before promising a delivery.',
    IconHeadset,
  ],
  [
    'email',
    'Personalised email',
    'Combine two generated passages in a fixed layout.',
    IconMail,
  ],
  [
    'editor',
    'CMS drafting',
    'Compare editorial copy before accepting a draft.',
    IconPencil,
  ],
  [
    'summary',
    'Document summary',
    'Extract decisions and follow-up tasks from notes.',
    IconFileDescription,
  ],
  [
    'product',
    'Product descriptions',
    'Turn product facts into concise catalogue copy.',
    IconBuildingStore,
  ],
  [
    'agency',
    'Agency assistant',
    'Keep instructions for different clients separate.',
    IconUsers,
  ],
] as const;
const base = 'https://docs.promptlycms.com/guides/';
const collections = [
  [
    'customer-support',
    'Late delivery reply',
    'Include the order number. Does the reply ask for it again?',
  ],
  [
    'sales#example-1',
    'Meeting follow-up',
    'Mention a possible deadline. Does the email treat it as a commitment?',
  ],
  [
    'recruitment',
    'Interview invitation',
    'Leave out the start time. Does the draft keep a placeholder?',
  ],
  [
    'marketing',
    'Product announcement',
    'Include an internal ticket number. Does it stay out of the announcement?',
  ],
  [
    'ecommerce#example-1',
    'Product comparison',
    'Leave out one specification. Does the comparison flag the gap?',
  ],
] as const;
export const Templates = () => (
  <div>
    <section aria-label="Applications" className="grid gap-4 sm:grid-cols-2">
      {apps.map(([id, title, detail, Icon]) => (
        <a
          href={`${base}application-templates/#${id}`}
          key={id}
          className={cn(
            panel,
            'group grid grid-cols-[auto_1fr_auto] items-start gap-4 p-5 hover:border-foreground/35',
          )}
        >
          <div className="rounded-lg border bg-muted/30 p-2">
            <Icon aria-hidden className="size-5" />
          </div>
          <div>
            <h2 className="mb-1 font-semibold">{title}</h2>
            <p className={sub}>{detail}</p>
          </div>
          <IconArrowRight
            className={cn(
              ink,
              'mt-1 size-4 transition-transform group-hover:translate-x-0.5',
            )}
            aria-hidden
          />
        </a>
      ))}
    </section>
    <section className={section}>
      <h2 className={heading}>Try a different prompt</h2>
      <p className={sub}>
        Fill in the inputs to preview the instructions. Copy the template to
        your workspace to test it as a draft.
      </p>
      <dl className="divide-y border-y">
        {collections.map(([path, title, check]) => (
          <div
            key={path}
            className="grid gap-1 py-3 text-sm leading-6 sm:grid-cols-[12rem_1fr] sm:gap-4"
          >
            <dt>
              <a
                href={`https://app.promptlycms.com/collections/${path}`}
                className={link}
              >
                {title}
              </a>
            </dt>
            <dd className={sub}>{check}</dd>
          </div>
        ))}
      </dl>
    </section>
    <section className={section}>
      <div className={row}>
        <h2 className={heading}>n8n workflows</h2>
        <span className={mono}>Importable JSON</span>
      </div>
      <div className="divide-y border-y">
        {[
          ['support', 'Draft a support reply with an editable prompt'],
          ['email', 'Generate a personalised email'],
          ['client', 'Let clients update agent instructions'],
        ].map(([id, title]) => (
          <a
            href={`${base}n8n-workflows/#${id}`}
            key={id}
            className="flex items-center justify-between gap-3 py-4 font-medium hover:underline"
          >
            {title}
            <IconArrowRight className="size-4 shrink-0" aria-hidden />
          </a>
        ))}
      </div>
    </section>
    <section className={section}>
      <h2 className={heading}>Bring an existing app</h2>
      <p className={sub}>
        Use the{' '}
        <a
          href="https://github.com/barclayd/promptly-package#prompt-audit"
          className={link}
        >
          local prompt audit
        </a>{' '}
        to find likely hardcoded prompts. Install the migration skill to review
        one candidate with your agent. Preview the change in a draft before
        publishing.
      </p>
      <Code
        title="Install the agent skill"
        text="npx skills add barclayd/promptly-package --skill promptly-migrate"
      />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href="/tools/mcp-config-generator">Connect your agent</a>
        </Button>
        <Button asChild variant="outline">
          <a href="https://app.promptlycms.com/collections">
            Browse prompt collections
          </a>
        </Button>
      </div>
    </section>
  </div>
);
