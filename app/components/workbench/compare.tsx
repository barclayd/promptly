import {
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { type ComparisonPath, comparisonPaths } from '~/lib/marketing';
import { cn } from '~/lib/utils';
import {
  heading,
  ink,
  link,
  mono,
  Panel,
  panel,
  row,
  section,
  split,
  sub,
} from './ui';

type Comparison = {
  title: string;
  description: string;
  name: string;
  fit: string;
  reason: string;
  steps: string[];
  check: string;
  source?: [string, string];
};
export const comparisons: Record<ComparisonPath, Comparison> = {
  '/compare/langfuse': {
    title: 'Promptly vs Langfuse',
    name: 'Langfuse',
    description:
      'Decide whether to manage prompts alongside traces or give editors their own publishing workflow.',
    fit: 'Your engineers use traces to investigate model failures. Langfuse combines tracing and evaluations with versioned prompts and release labels. It also offers a self-hosted deployment.',
    reason:
      'Your writer needs to edit a shared draft alongside an agent, preview resolved messages, then publish a reusable email section. Keep tracing in the application if you already have it.',
    steps: [
      'Record which Langfuse label and version the support agent uses. Export the text, variables and model settings separately.',
      'Translate variables into Promptly fields. Check nested inputs and snippet dependencies before previewing two sample tickets.',
      'Publish one reviewed prompt. Fetch its explicit version in staging and include that version in your existing traces. Keep the original label available for rollback.',
    ],
    check:
      'Can an engineer connect a bad response to the exact published version without asking a writer what changed?',
    source: [
      'Langfuse prompt management',
      'https://langfuse.com/docs/prompt-management/overview',
    ],
  },
  '/compare/promptlayer': {
    title: 'Promptly vs PromptLayer',
    name: 'PromptLayer',
    description:
      'Compare a registry tied to execution history with a shared editor for prompts, snippets and composed documents.',
    fit: 'Your team relies on PromptLayer’s Prompt Registry, release labels, playground and request history to investigate changes together.',
    reason:
      'Several teams reuse one approved paragraph or need a fixed email shell around two generated sections. A Promptly composer can reference published prompts and reuse their outputs.',
    steps: [
      'Pick one released template. Write down its label, input variables, message order and required response fields.',
      'Move only the parts that should vary into a draft. Leave disclaimers in static composer segments and compare the rendered message order.',
      'Pin the first published version in a test workflow. Compare outputs on your existing evaluation cases before switching over.',
    ],
    check:
      'Change the greeting and confirm the exact legal footer still matches the approved text.',
    source: [
      'PromptLayer Prompt Registry',
      'https://docs.promptlayer.com/features/prompt-registry/overview',
    ],
  },
  '/compare/langsmith': {
    title: 'Promptly vs LangSmith',
    name: 'LangSmith',
    description:
      'Choose a prompt workflow for teams using evaluation datasets, shared drafts and production releases.',
    fit: 'Your release decision lives in a LangSmith dataset. Running evaluations from the playground and debugging traces in the same place can outweigh a separate editorial workflow.',
    reason:
      'A product or support lead owns release wording. A developer can fetch published versions from TypeScript or REST while the editor works with an assistant through MCP.',
    steps: [
      'Save the baseline messages, tool definitions and dataset expectations. Keep your evaluator and orchestration code in place.',
      'Recreate one text template using the same input names. Compare the fully resolved messages before running the model.',
      'Feed one pinned Promptly version into the existing evaluation workflow. Compare the same examples, including failed cases, before changing production.',
    ],
    check:
      'Can the evaluator reproduce an old run after a teammate edits the shared draft?',
    source: [
      'LangSmith playground evaluations',
      'https://docs.langchain.com/langsmith/run-evaluation-from-playground',
    ],
  },
  '/compare/humanloop-alternatives': {
    title: 'Humanloop alternatives for archived prompts',
    name: 'Your Humanloop archive',
    description:
      'Rebuild a working prompt from an existing export while preserving the evidence behind past releases.',
    fit: 'Humanloop announced a platform sunset for 8 September 2025. Keep an offline export as the source for historical versions, logs and evaluations. If you only need an audit trail, a read-only archive may be enough.',
    reason:
      'You have exported prompts and want to resume shared editing, controlled publication and versioned API reads. For experiments with evaluation datasets, also consider LangSmith or Langfuse.',
    steps: [
      'Work on a copy of the export. Inventory prompts, versions, environments and any linked files. Remove personal data from test examples.',
      'Rebuild one template. Map each role and variable explicitly. Keep unsupported tools and evaluation logic in your application.',
      'Create a mapping between legacy IDs and new releases. Compare a sample output contract before moving the next template. Retain the originals.',
    ],
    check:
      'Given an old log entry, can a teammate find the corresponding archived version and its replacement?',
    source: [
      'Humanloop migration notice',
      'https://humanloop.com/docs/guides/migrating-from-humanloop',
    ],
  },
  '/compare/notion': {
    title: 'Managing AI prompts in Notion vs Promptly',
    name: 'Notion',
    description:
      'Keep the writing brief close to editorial notes while giving your application a version it can fetch.',
    fit: 'One writer experiments manually and copies text into a chat. Instructions, comments, examples and background research belong together. A page can handle that well.',
    reason:
      'The copy is consumed by software. An editor needs a draft that can change while the app keeps using the last published instructions.',
    steps: [
      'Choose the paragraph the model actually receives. Move discussion, alternative phrasings and private notes outside it.',
      'Create a draft with named variables. Preview two records and check that internal notes never appear.',
      'Publish and link the brief to the Promptly editor. Give the developer the prompt ID and keep one source for production wording.',
    ],
    check:
      'Edit the brief. Does the next production request remain unchanged until someone explicitly publishes?',
  },
  '/compare/google-sheets': {
    title: 'Google Sheets vs a prompt CMS',
    name: 'Google Sheets',
    description:
      'Decide which cells should remain source data and which instructions should become a published prompt.',
    fit: 'Each row is a different input, such as a product name, unit price or support ticket. A spreadsheet is a practical way to review and clean a batch.',
    reason:
      'A formula repeats instructions down hundreds of rows or multiple automations read one editable cell. Centralise the instruction and keep the rows as examples.',
    steps: [
      'Separate the shared instruction from one row of sample values. Export only the fields the model needs.',
      'Turn headers into named inputs. Test a blank cell, a zero quantity and an item containing a line break.',
      'Fetch one published version at the start of a batch. Save its ID alongside the results so a change midway through cannot mix versions.',
    ],
    check:
      'Run the same three rows twice with a pinned version. Can you identify the exact instructions used on every row?',
  },
  '/compare/migrate-hardcoded-prompts': {
    title: 'Migrate hardcoded prompts to a CMS',
    name: 'Source control',
    description:
      'Move one prompt out of a codebase, compare the exact rendered messages and keep a safe way back.',
    fit: 'Developers own every edit and the prompt changes with an API contract. Keeping that contract and its instructions in a reviewed commit can be simpler.',
    reason:
      'A one-line copy change waits on a full deployment. Move the editable wording and keep authorisation, input validation and tool execution in code.',
    steps: [
      'Inventory strings passed to your model client. Pick a low-risk text-only request. Save the rendered messages for a typical input and an edge case.',
      'Create a draft, preserving whitespace and variable names. Run both fixtures through it. Compare the strings before spending money on generations.',
      'Publish, pin the release and switch one caller behind a feature flag. Keep the old path available until you can reproduce the new response shape.',
    ],
    check:
      'Disable the remote path in staging. Can the original code still serve both cases while the team investigates?',
  },
  '/compare/prompt-management-tools': {
    title: 'Prompt management tools for small teams',
    name: 'Your current workflow',
    description:
      'Choose between Git, an editorial workspace and an evaluation platform with a practical release rehearsal.',
    fit: 'A single developer can own the code and release together. Choose Git for code review, Notion for a shared writing brief or Sheets for batch inputs. If trace analysis drives the decision, shortlist Langfuse or LangSmith. For a registry with request history, also test PromptLayer.',
    reason:
      'A writer and an engineer share responsibility for a live feature. Try the same task in each shortlisted tool and track the steps each person can finish independently.',
    steps: [
      'Ask a writer to change how a support reply handles missing order numbers. Do not give them deployment permissions.',
      'Have a second person compare two test tickets, inspect the changed variables and approve a release.',
      'Ask the engineer to recover the prior version. Record minutes spent, steps that required help and any release that accidentally included a draft.',
    ],
    check:
      'Can the team prove what changed, who reviewed it and what the app will serve after a rollback?',
  },
};

export const CompareList = ({ skip }: { skip?: ComparisonPath }) => (
  <div className="divide-y border-y">
    {comparisonPaths
      .filter((p) => p !== skip)
      .map((p) => (
        <a
          href={p}
          key={p}
          className="group flex items-center justify-between gap-5 py-5"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight group-hover:underline">
              {comparisons[p].title}
            </h2>
            <p className={cn(sub, 'mt-1')}>{comparisons[p].description}</p>
          </div>
          <IconArrowRight className="size-5 shrink-0" aria-hidden />
        </a>
      ))}
  </div>
);
export const Comparison = ({ path }: { path: ComparisonPath }) => {
  const item = comparisons[path];
  const [done, set] = useState<number[]>([]);
  return (
    <article>
      <div className={split}>
        <Panel title={item.name}>
          <p className="p-5 leading-7">{item.fit}</p>
          {item.source && (
            <a
              className={cn(
                link,
                'mx-5 mb-5 inline-flex items-center gap-2 text-sm',
              )}
              href={item.source[1]}
            >
              {item.source[0]}{' '}
              <IconArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </Panel>
        <Panel title="When to try Promptly" className="border-emerald-600/30">
          <p className="p-5 leading-7">{item.reason}</p>
          <Button className="mx-5 mb-5" asChild variant="outline">
            <a href="/#example">
              Try a release <IconArrowRight aria-hidden />
            </a>
          </Button>
        </Panel>
      </div>
      <section className={section}>
        <div className={row}>
          <h2 className={heading}>Rehearse one release</h2>
          <span className={mono}>{done.length} / 3 complete</span>
        </div>
        <div className={cn(panel, 'divide-y')}>
          {item.steps.map((step, i) => (
            <label
              key={step}
              className="flex cursor-pointer items-start gap-4 p-5 text-[15px] leading-6 hover:bg-muted/40"
            >
              <input
                type="checkbox"
                checked={done.includes(i)}
                onChange={(e) =>
                  set(
                    e.target.checked
                      ? [...done, i]
                      : done.filter((n) => n !== i),
                  )
                }
                className="mt-1 size-4 shrink-0 accent-emerald-600"
              />
              {step}
            </label>
          ))}
        </div>
        <div className="flex items-start gap-3">
          <IconCheck className={cn(ink, 'mt-1 size-5 shrink-0')} aria-hidden />
          <p className="leading-7">{item.check}</p>
        </div>
        <p className={sub}>
          Use the{' '}
          <a className={link} href="/tools/prompt-diff">
            prompt diff
          </a>{' '}
          on two resolved messages, then{' '}
          <a
            className={link}
            href="https://docs.promptlycms.com/mcp/compare-prompt-versions/"
          >
            compare an actual release
          </a>
          . Start with fictional tickets. This checklist resets on refresh.
        </p>
      </section>
      <section className={section}>
        <h2 className={heading}>Other approaches</h2>
        <div className="flex flex-wrap gap-2">
          {comparisonPaths
            .filter((p) => p !== path)
            .map((p) => (
              <Button variant="outline" size="sm" asChild key={p}>
                <a href={p}>{comparisons[p].name}</a>
              </Button>
            ))}
        </div>
      </section>
    </article>
  );
};
