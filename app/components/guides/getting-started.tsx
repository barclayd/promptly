import {
  cmsDraftingGuideUrl,
  composerExampleUrl,
  sdkExampleUrl,
} from '~/lib/marketing';

const docs = 'https://docs.promptlycms.com';

export const migrationGuide = [
  {
    id: 'baseline',
    title: 'Preserve the current behaviour',
    body: (
      <>
        <p>
          Take a delivery assistant that replies to late orders. Support wants
          the assistant to ask for an order number. Right now the team has to
          change this line in a server handler and deploy the app.
        </p>
        <pre>
          <code>const systemMessage = 'Apologise briefly for the delay.';</code>
        </pre>

        <p>
          Create a prompt in Promptly. Copy the existing instruction into the
          system message and enter <code>$&#123;ticket&#125;</code> as the user
          message. Give <code>ticket</code> a string input and preview it with
          “My delivery was due yesterday. What should I do?”
        </p>
        <p>
          Keep the same model and settings. Publish this baseline, then copy its
          prompt ID. A draft alone cannot be fetched through the runtime API.
        </p>
      </>
    ),
  },
  {
    id: 'fetch',
    title: 'Fetch the published version on your server',
    body: (
      <>
        <p>
          Follow the{' '}
          <a href={`${docs}/getting-started/installation/`}>
            SDK installation guide
          </a>
          . Set <code>PROMPTLY_API_KEY</code> and{' '}
          <code>DELIVERY_PROMPT_ID</code> on the server. Pass the prepared
          messages to the same model call as before.
        </p>
        <pre>
          <code>{`import { createPromptlyClient } from '@promptlycms/prompts';

const client = createPromptlyClient();
const id = process.env.DELIVERY_PROMPT_ID;
if (!id) throw new Error('Missing delivery prompt ID');

const prompt = await client.getPrompt(id);
const ticket = 'My delivery was due yesterday. What should I do?';
const messages = [
  { role: 'system', content: prompt.systemMessage },
  { role: 'user', content: prompt.userMessage({ ticket }) },
];`}</code>
        </pre>
        <p>
          Check the version and rendered messages against your baseline before
          switching traffic. If retrieval fails, route the ticket to a person or
          use a previously approved response. Keep your existing fallback until
          you’ve tested that path. See{' '}
          <a href={`${docs}/guides/error-handling/`}>SDK error handling</a>.
        </p>
      </>
    ),
  },
  {
    id: 'release',
    title: 'Change the instruction without shipping code',
    body: (
      <>
        <p>
          In the draft, add “Ask for the order number so support can check the
          tracking.” Run the same ticket against both versions. Check that the
          new reply asks for the number and avoids inventing a delivery date.
          Include a second ticket that already contains the number to catch
          unnecessary questions.
        </p>
        <p>
          Publish when the replies meet your criteria. Fetch the same ID again
          and compare <code>prompt.version</code>. Check caches and any explicit
          version pin if the old reply persists. To reverse the edit, restore
          the earlier text as a draft and publish it again.
        </p>
      </>
    ),
  },
  {
    id: 'local',
    title: 'Try it locally',
    body: (
      <>
        <p>
          The <a href={sdkExampleUrl}>runnable SDK example</a> uses a local
          server and fictional data. It runs without an API key or a model call.
        </p>
        <p>
          Watch the version for <code>delivery-reply</code>. The first read and
          the read after saving a draft both return <code>1.0.0</code>. The
          first read after publication returns <code>1.1.0</code>. The final
          request explicitly asks for <code>1.0.0</code>, so it still gets the
          original apology. If that surprises you,{' '}
          <a href="/guides/app-using-old-prompt">
            check which version your app requests
          </a>
          .
        </p>
        <p>
          Need an email with a fixed heading and sign-off?{' '}
          <a href={composerExampleUrl}>Run the TypeScript composer example</a>{' '}
          to assemble two replies without calling a model.
        </p>
        <p>
          Still choosing a workflow?{' '}
          <a href="/guides/prompt-cms-vs-git">Compare a prompt CMS with Git</a>.
        </p>
      </>
    ),
  },
];
export const decisionGuide = [
  {
    id: 'options',
    title: 'Four ways to ship the same change',
    body: (
      <>
        <p>
          Suppose support wants your assistant to ask for an order number when a
          delivery is late. The change is one sentence. Who can review that
          sentence, test it and put it live?
        </p>

        <dl className="divide-y border-y">
          {[
            [
              'Git',
              'An engineer changes a string or file, reviews the diff in a pull request and ships it through your release process. Revert the commit and redeploy to undo it. This works well when code and prompts must change together.',
            ],
            [
              'Shared library',
              'Support updates a template in a shared collection. A teammate can copy it into a chat right away. If the app uses its own copy, someone still has to update that copy and check which version is live.',
            ],
            [
              'Prompt registry',
              'The app fetches an ID or version. A maintainer publishes a revised template and moves a release label or updates the pin. A registry is often enough when engineers already have testing and review tools.',
            ],
            [
              'Prompt CMS',
              'Support edits a shared draft and compares replies on the original ticket. A publisher releases the change while the app keeps requesting the same ID. The team can restore an older draft and republish it.',
            ],
          ].map(([name, detail]) => (
            <div key={name} className="grid gap-2 py-5 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold text-foreground">{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <p>
          For a closer look at rollback, compare{' '}
          <a href="https://git-scm.com/docs/git-revert">
            reverting a Git commit
          </a>{' '}
          with loading an earlier version from a registry such as the{' '}
          <a href="https://mlflow.org/docs/latest/genai/prompt-registry/">
            MLflow Prompt Registry
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: 'git',
    title: 'When Git is enough',
    body: (
      <>
        <p>
          If prompts rarely change, everyone making edits works in Git and your
          tests run on each pull request, keep that workflow. A remote fetch
          adds a dependency and a failure mode. A change to required variables,
          tool permissions or output shape often needs an application release
          anyway.
        </p>
      </>
    ),
  },
  {
    id: 'cms',
    title: 'When a prompt CMS helps',
    body: (
      <>
        <p>
          Consider a CMS when people who understand the customer problem wait on
          engineering for wording changes. Give them a way to preview the exact
          input, compare versions and decide who can publish. Keep input
          validation and code review for changes to the contract between prompt
          and app.
        </p>
        <p>
          Some registries also have editors. Compare the actual workflow by
          asking a teammate to change the delivery reply, check the live version
          and undo the edit. See{' '}
          <a href="/#example">how Promptly handles the example</a> and{' '}
          <a href={`${docs}/guides/fetching-prompts/`}>
            how version selection works
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: 'start',
    title: 'Start with one prompt',
    body: (
      <>
        <p>
          Choose a low-risk reply. Record how long it takes to get the next edit
          live and whether you can identify the exact instruction behind a
          response. Follow the{' '}
          <a href="/guides/move-prompts-out-of-code">migration guide</a> before
          moving other prompts.
        </p>
        <p>
          See how to{' '}
          <a href={cmsDraftingGuideUrl}>add a draft button to your CMS</a>. The
          button and server code stay in Git. Your team can revise the
          instructions in Promptly.
        </p>
      </>
    ),
  },
];
