import {
  IconArrowRight,
  IconArrowsDiff,
  IconBraces,
  IconBrandTypescript,
  IconCalculator,
  IconChartBar,
  IconGitBranch,
  IconPlugConnected,
  IconVariable,
} from '@tabler/icons-react';
import { type ToolPath, toolPaths } from '~/lib/marketing';
import { cn } from '~/lib/utils';
import { CostTool } from './cost';
import {
  DiffTool,
  Generator,
  HistoryTool,
  McpTool,
  Validator,
} from './editors';
import { ink, mono, panel, row, sub } from './ui';

type Tool = {
  title: string;
  label: string;
  description: string;
  icon: typeof IconBraces;
  render: () => React.ReactNode;
};
export const tools: Record<ToolPath, Tool> = {
  '/tools/prompt-cost-calculator': {
    label: 'Cost calculator',
    title: 'AI prompt cost calculator',
    description:
      'Estimate the cost of one response and a month of traffic. Enter token counts or paste a sample prompt.',
    icon: IconCalculator,
    render: () => <CostTool />,
  },
  '/tools/model-cost-comparison': {
    label: 'Model comparison',
    title: 'AI model cost comparison',
    description:
      'Compare the same workload across six models from OpenAI, Anthropic and Google. Add your own rates and export the results.',
    icon: IconChartBar,
    render: () => <CostTool compare />,
  },
  '/tools/prompt-diff': {
    label: 'Prompt diff',
    title: 'Compare two prompts',
    description:
      'Find exactly which words changed between the prompt in production and a proposed revision.',
    icon: IconArrowsDiff,
    render: DiffTool,
  },
  '/tools/prompt-variable-validator': {
    label: 'Variable validator',
    title: 'Prompt variable validator',
    description:
      'Check your template against sample JSON. Catch missing fields and unused inputs before a model sees them.',
    icon: IconVariable,
    render: Validator,
  },
  '/tools/prompt-to-typescript': {
    label: 'TypeScript converter',
    title: 'Convert a prompt to TypeScript',
    description:
      'Turn a prompt template into a typed function. Get autocomplete for each input without adding a dependency.',
    icon: IconBrandTypescript,
    render: () => <Generator />,
  },
  '/tools/json-schema-builder': {
    label: 'Schema builder',
    title: 'JSON Schema builder for AI outputs',
    description:
      'Start with an example of the response you want. Generate a schema for nested fields, arrays and mixed values.',
    icon: IconBraces,
    render: () => <Generator schema />,
  },
  '/tools/mcp-config-generator': {
    label: 'MCP configuration',
    title: 'Promptly MCP configuration generator',
    description:
      'Set up Claude Code, Codex, Cursor or ChatGPT with the smallest set of permissions your task needs.',
    icon: IconPlugConnected,
    render: McpTool,
  },
  '/tools/prompt-version-history': {
    label: 'Version history',
    title: 'Prompt version history',
    description:
      'Save snapshots of a prompt, compare revisions and export a Markdown history before you leave the page.',
    icon: IconGitBranch,
    render: HistoryTool,
  },
};

export const ToolRail = ({ active }: { active: ToolPath }) => (
  <nav aria-label="Prompt tools" className="hidden lg:block">
    <p className="mb-3 px-3 text-xs font-medium text-muted-foreground">Tools</p>
    {toolPaths.map((path) => {
      const { icon: Icon, label } = tools[path];
      return (
        <a
          className="mb-1 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          key={path}
          href={path}
          aria-current={active === path ? 'page' : undefined}
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </a>
      );
    })}
    <div className="my-5 border-t" />
    {[
      ['/templates', 'Templates'],
      ['/challenge', 'Weekly challenge'],
      ['/research', 'Research'],
      ['/compare', 'Comparisons'],
    ].map(([url, label]) => (
      <a
        key={url}
        className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-muted"
        href={url}
      >
        {label}
        <IconArrowRight className="size-4" aria-hidden />
      </a>
    ))}
  </nav>
);

// These scaled-down previews show exactly what a visitor can do in each tool.
const examples = [
  <div key="cost" className="w-54">
    <div className={row}>
      <span className="font-sans text-2xl font-semibold tracking-tight">
        $112.50
      </span>
      <span className="text-muted-foreground">50k calls</span>
    </div>
    <div className="mt-3 flex h-6 gap-0.5">
      {Array.from({ length: 42 }, (_, n) => (
        <span
          key={String(n)}
          className={cn(
            'flex-1 rounded-[1px]',
            n < 17 ? 'bg-emerald-500' : 'bg-indigo-500',
          )}
        />
      ))}
    </div>
  </div>,
  <div key="model" className="grid w-56 gap-2">
    {[
      ['Mini', 30],
      ['Haiku', 36],
      ['Sonnet', 108],
    ].map(([name, w]) => (
      <div key={name} className="flex items-center gap-3">
        <span className="w-14">{name}</span>
        <div className="h-2.5 w-32 rounded-xs bg-muted">
          <div
            className="h-full rounded-xs bg-indigo-500"
            style={{ width: w }}
          />
        </div>
      </div>
    ))}
  </div>,
  <div key="diff" className="grid rotate-[-3deg] gap-2 leading-6">
    <del className="rounded bg-rose-500/15 px-2 text-rose-700 dark:text-rose-300">
      Ask for the order ID.
    </del>
    <ins className={cn(ink, 'rounded bg-emerald-500/15 px-2 no-underline')}>
      Ask only if it’s missing.
    </ins>
  </div>,
  <div key="validate" className="flex items-center gap-2">
    Hello,{' '}
    <span className="rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-blue-700 dark:text-blue-300">
      {`\${name}`}
    </span>
    <IconArrowRight className="size-4" />
    <span className={ink}>Alex</span>
  </div>,
  <div key="types" className="leading-6">
    <span className="text-indigo-600 dark:text-indigo-300">type</span>{' '}
    PromptInput = {'{'}
    <br />
    <span className="pl-5">
      ticket: <span className={ink}>string</span>
    </span>
    <br />
    {'}'}
  </div>,
  <div key="schema" className="grid gap-1.5">
    <span>{'{ }'} reply</span>
    <div className="ml-2 grid gap-1 border-l border-muted-foreground/50 pl-4">
      <span>
        subject <span className={ink}>string</span>
      </span>
      <span>
        urgent{' '}
        <span className="text-indigo-600 dark:text-indigo-300">boolean</span>
      </span>
    </div>
  </div>,
  <div key="config" className="flex items-center">
    <span className="rounded-lg border bg-background px-3 py-2 shadow-xs">
      Agent
    </span>
    <span className="w-8 border-t border-dashed border-muted-foreground" />
    <IconPlugConnected className={cn('size-5', ink)} />
    <span className="w-8 border-t border-dashed border-muted-foreground" />
    <span className="rounded-lg border bg-background px-3 py-2 shadow-xs">
      Promptly
    </span>
  </div>,
  <div key="history" className="flex">
    {['v1.0', 'v1.1', 'Draft'].map((label, i) => (
      <div
        key={label}
        className={cn(
          'flex h-18 w-20 flex-col gap-2 rounded-md border bg-background p-2 shadow-sm',
          i === 0
            ? '-rotate-6'
            : i === 2
              ? '-ml-3 rotate-6 text-emerald-700 dark:text-emerald-300'
              : '-ml-3',
        )}
      >
        <span>{label}</span>
        <span className="h-1 rounded bg-current opacity-20" />
        <span className="h-1 w-2/3 rounded bg-current opacity-20" />
      </div>
    ))}
  </div>,
];
const Preview = ({ index }: { index: number }) => {
  return (
    <div
      aria-hidden
      className={cn(
        mono,
        'grid h-32 place-items-center overflow-hidden border-b bg-muted/30 transition-colors group-hover:bg-muted/65',
      )}
      style={{
        backgroundImage:
          'radial-gradient(color-mix(in srgb, currentColor 15%, transparent) .7px, transparent .7px)',
        backgroundSize: '10px 10px',
      }}
    >
      <div className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-1">
        {examples[index]}
      </div>
    </div>
  );
};

export const ToolIndex = () => (
  <>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {toolPaths.map((path, i) => {
        const tool = tools[path];
        return (
          <a
            key={path}
            href={path}
            className={cn(
              panel,
              'group transition-colors hover:border-foreground/35',
            )}
          >
            <Preview index={i} />
            <div className="p-5">
              <div className={row}>
                <h2 className="font-semibold tracking-tight">{tool.label}</h2>
                <IconArrowRight
                  className="size-4 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5"
                  aria-hidden
                />
              </div>
              <p className={cn(sub, 'mt-1.5')}>{tool.description}</p>
            </div>
          </a>
        );
      })}
      <a
        href="/challenge"
        className={cn(
          panel,
          'group flex flex-col justify-between gap-6 bg-foreground p-6 text-background',
        )}
      >
        <span className={mono}>Weekly challenge</span>
        <h2 className="max-w-60 text-3xl font-medium tracking-tight text-balance">
          Which reply would you ship?
        </h2>
        <div className="flex items-center gap-2 text-sm">
          Pick a reply{' '}
          <IconArrowRight
            className="size-4 transition-transform motion-safe:group-hover:translate-x-1"
            aria-hidden
          />
        </div>
      </a>
    </div>
  </>
);
