import {
  IconChevronDown,
  IconGitBranch,
  IconMessage,
} from '@tabler/icons-react';
import { draftingExampleUrl, sdkExampleUrl } from '~/lib/marketing';

const linkClass =
  'font-medium text-indigo-700 dark:text-indigo-300 underline underline-offset-4 hover:decoration-2';

const replies = [
  {
    version: '1.0.0',
    label: 'Before publishing',
    text: 'Sorry your delivery is late.',
  },
  {
    version: '1.1.0',
    label: 'After publishing',
    text: 'Sorry your delivery is late. Could you send your order number so we can check the tracking?',
  },
];

// This local illustration mirrors the public SDK example. Both versions are
// in the static page and the native radio controls work without JavaScript.
export const PromptExample = () => (
  <details className="group mt-8">
    <summary className="mx-auto flex w-fit cursor-pointer list-none items-center gap-2 py-2 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300 [&::-webkit-details-marker]:hidden">
      Try a prompt CMS example
      <IconChevronDown
        aria-hidden="true"
        className="size-4 motion-safe:transition-transform group-open:rotate-180"
      />
    </summary>
    {/* Keep the hash target inside the disclosure so browsers reveal it on arrival. */}
    <section
      id="example"
      aria-labelledby="example-heading"
      className="grid scroll-mt-20 gap-10 pt-8 lg:grid-cols-2 lg:items-center lg:gap-16"
    >
      <div className="space-y-5">
        <h3
          id="example-heading"
          className="text-balance text-2xl font-bold tracking-tight sm:text-3xl"
        >
          See how a support reply changes
        </h3>
        <p className="text-lg leading-relaxed text-muted-foreground">
          A prompt CMS gives writers, product managers and developers a shared
          place to edit, test and publish the instructions an AI app uses.
        </p>
        <p className="leading-relaxed text-muted-foreground">
          Take a late delivery. The support team wants the assistant to ask for
          an order number as well as apologise. A writer or an{' '}
          <a className={linkClass} href="/guides/claude-code-mcp-prompts">
            AI agent like Claude Code connected over MCP
          </a>{' '}
          can edit the shared draft. The team can preview it and test both
          versions against the same ticket before publishing.
        </p>
        <p className="leading-relaxed text-muted-foreground">
          Your app keeps fetching the published version by ID. You can{' '}
          <a
            className={linkClass}
            href="/guides/update-prompts-without-redeploying"
          >
            update the prompt without redeploying
          </a>
          . The next uncached request for the latest version picks up the
          change. To{' '}
          <a className={linkClass} href="/guides/roll-back-production-prompt">
            roll back
          </a>
          , restore the previous text as a draft and publish again.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <a className={linkClass} href={sdkExampleUrl}>
            Run the SDK example
          </a>
          <a className={linkClass} href="/guides/move-prompts-out-of-code">
            Move prompts out of code
          </a>
        </div>
      </div>

      <figure className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xl shadow-indigo-500/5">
        <figcaption className="flex items-center gap-2 border-b px-5 py-4 font-semibold sm:px-7">
          <IconMessage
            aria-hidden="true"
            className="size-5 text-indigo-600 dark:text-indigo-400"
          />
          Sample support ticket
        </figcaption>
        <div className="space-y-5 p-5 sm:p-7">
          <blockquote className="text-lg font-medium">
            “My delivery was due yesterday. What should I do?”
          </blockquote>
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <IconGitBranch aria-hidden="true" className="size-4" />
              Proposed prompt change
            </h4>
            <p className="rounded-lg bg-muted/70 p-4 font-mono text-sm leading-relaxed">
              Apologise briefly for the delay.{' '}
              <ins className="bg-emerald-100 text-emerald-900 no-underline dark:bg-emerald-950 dark:text-emerald-200">
                Ask for the order number so support can check the tracking.
              </ins>
            </p>
          </div>

          <fieldset className="grid min-w-0 grid-cols-2">
            <legend className="mb-3 max-w-full break-words font-mono text-sm text-muted-foreground">
              getPrompt('delivery-reply')
            </legend>
            {replies.map(({ label, version, text }, index) => (
              <div key={version} className="contents">
                <label className="relative row-start-1 flex cursor-pointer items-center justify-center border-b-2 border-transparent px-1 py-3 text-center text-sm font-medium text-muted-foreground has-checked:border-indigo-600 has-checked:text-indigo-700 has-focus-visible:ring-2 has-focus-visible:ring-ring dark:has-checked:border-indigo-400 dark:has-checked:text-indigo-300">
                  <input
                    type="radio"
                    name="sample-publish-state"
                    defaultChecked={index === 0}
                    className="sr-only"
                  />
                  {label}
                </label>
                <div className="col-span-full row-start-2 hidden min-h-32 space-y-2 pt-4 [label:has(:checked)+&]:block">
                  <p className="text-xs font-medium text-muted-foreground">
                    Sample reply · v{version}
                  </p>
                  <p className="leading-relaxed">{text}</p>
                </div>
              </div>
            ))}
          </fieldset>
          <p className="text-xs text-muted-foreground">
            The local example disables caching with{' '}
            <code>Cache-Control: no-store</code>.{' '}
            <a className={linkClass} href={draftingExampleUrl}>
              Draft a sample reply
            </a>
            .
          </p>
        </div>
      </figure>
    </section>
  </details>
);
