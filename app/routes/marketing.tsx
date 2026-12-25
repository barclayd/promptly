import { IconArrowUpRight } from '@tabler/icons-react';
import { useLocation } from 'react-router';
import { FooterSection } from '~/components/landing/footer-section';
import { Navigation } from '~/components/landing/navigation';
import { Button } from '~/components/ui/button';
import { type MarketingPath, marketingMeta } from '~/lib/marketing';
import type { Route } from './+types/marketing';

const docs = 'https://docs.promptlycms.com';
const email = 'enquiries@danbarclay.dev';
const sample =
  'https://github.com/barclayd/promptly-package/tree/main/docs/examples';

const EmailLink = ({ subject }: { subject: string }) => (
  <a
    href={`mailto:${email}?subject=${encodeURIComponent(`Promptly ${subject}`)}`}
  >
    {email}
  </a>
);

const Contact = () => (
  <>
    <h2>Talk to sales</h2>
    <p>
      Tell us what you’re building, how many people will edit prompts and
      roughly how many requests you expect each month. Your message goes to the
      Promptly enquiries inbox.
    </p>
    <Button asChild size="lg">
      <a href={`mailto:${email}?subject=Promptly%20sales%20enquiry`}>
        Email sales <IconArrowUpRight aria-hidden="true" />
      </a>
    </Button>
    <h2>Get help with your workspace</h2>
    <p>
      Write to <EmailLink subject="support" /> with the step you tried, what you
      expected and any error message. Leave out credentials, prompt content and
      customer details.
    </p>
    <p>
      For setup questions, start with the{' '}
      <a href={`${docs}/getting-started/quick-start/`}>
        TypeScript quick start
      </a>{' '}
      or <a href={`${docs}/mcp/connect/`}>connect your AI agent</a>.
    </p>
  </>
);

const Security = () => (
  <>
    <h2>Control who can make changes</h2>
    <p>
      Invite teammates to a workspace and review member roles in Team settings.
      Keep administrator access limited to the people who need to manage
      membership and provider keys.
    </p>
    <p>
      When you connect an agent over MCP, choose the permissions it needs. An
      agent can work on a draft without permission to publish. Review its{' '}
      <a href={`${docs}/mcp/tools/`}>available tools</a> before you grant
      publishing access.
    </p>
    <h2>Keep credentials on the server</h2>
    <p>
      Store your Promptly API key in a server environment variable. Anyone with
      the key may be able to fetch published content. Revoke a key if it leaks
      and update your deployment with the replacement.
    </p>
    <p>
      Promptly encrypts model provider keys before saving them. Model tests use
      those credentials to send the selected input to the provider. Use
      fictional test data and keep secrets out of prompt templates.
    </p>
    <h2>Report a security issue</h2>
    <p>
      Contact <EmailLink subject="security report" /> privately with the
      affected feature and a description of what happened. Omit access tokens
      and personal data.
    </p>
  </>
);

const Privacy = () => (
  <>
    <h2>Accounts and workspaces</h2>
    <p>
      Promptly stores account details such as your name, email, sign-in method
      and workspace membership. These let you sign in, receive invitations and
      access the right team’s work. The app uses cookies to maintain your
      session and remember settings such as your colour theme.
    </p>
    <p>
      Your workspace holds prompts, version history, sample inputs, model
      settings and records of changes. Other workspace members can see shared
      content according to their access. Use fictional examples when testing a
      prompt.
    </p>
    <h2>Services involved</h2>
    <p>
      Cloudflare hosts Promptly and processes web requests, application data and
      diagnostic logs. Resend delivers invitations and service emails. Stripe
      processes subscriptions and payments. If you sign in with a third party,
      that provider handles authentication.
    </p>
    <p>
      When you run a model test, the selected provider receives the messages and
      input needed to generate a response. Connected agents can access content
      through the permissions you grant. Check the provider’s own policies
      before sharing sensitive material.
    </p>
    <h2>Optional analytics</h2>
    <p>
      Analytics are off by default. If you opt in through Analytics preferences
      in the footer, a first-party cookie stores the public page where you opted
      in and a broad traffic source for seven days. We use these to count visits
      and clicks on sign-up and sales links. If you create a workspace during
      that time, we save the source and page with your account to measure
      whether you publish a first prompt. The measurement excludes prompt text,
      search queries and API keys.
    </p>
    <p>
      Untick the box in the footer to remove the cookie and stop future
      measurement. Contact us if you want previously saved account information
      removed.
    </p>
    <h2>Managing your data</h2>
    <p>
      Removing a prompt from your workspace can leave records in version
      history. To request access, correction or deletion, or to ask about
      retention, email <EmailLink subject="privacy enquiry" /> from your account
      address. Include the workspace name and leave out credentials.
    </p>
  </>
);

const Terms = () => (
  <>
    <h2>Accounts and team access</h2>
    <p>
      A workspace brings together your prompts, versions and model settings.
      Members can work on shared content. Check the members and connected agents
      before you add confidential information or grant the ability to publish.
    </p>
    <h2>Publishing changes</h2>
    <p>
      Saving a draft leaves the published version in place. Apps that request
      the latest version can pick up a change as soon as it is published. Test
      changes on sample inputs before releasing them. If your app pins a
      version, update the pin separately.
    </p>
    <h2>Plans and provider costs</h2>
    <p>
      Check the <a href="/#pricing">current plan limits</a> and your workspace
      billing settings for plan, trial and renewal details. Review the amount
      and billing interval shown at checkout before subscribing. Model providers
      may charge for tests and application requests separately.
    </p>
    <h2>Existing agreements</h2>
    <p>
      This page explains how the service works. If your organisation has a
      separate agreement with Promptly, refer to that agreement for its terms.
      For questions about a subscription or access to your workspace,{' '}
      <a href="/contact">contact Promptly</a>.
    </p>
  </>
);

const MigrationGuide = () => (
  <>
    <p>
      Take a delivery assistant that replies to late orders. Support wants the
      assistant to ask for an order number. Right now the team has to change
      this line in a server handler and deploy the app.
    </p>
    <pre>
      <code>const systemMessage = 'Apologise briefly for the delay.';</code>
    </pre>
    <h2>1. Preserve the current behaviour</h2>
    <p>
      Create a prompt in Promptly. Copy the existing instruction into the system
      message and enter <code>$&#123;ticket&#125;</code> as the user message.
      Give <code>ticket</code> a string input and preview it with “My delivery
      was due yesterday. What should I do?”
    </p>
    <p>
      Keep the same model and settings. Publish this baseline, then copy its
      prompt ID. A draft alone cannot be fetched through the runtime API.
    </p>
    <h2>2. Fetch the published version on your server</h2>
    <p>
      Follow the{' '}
      <a href={`${docs}/getting-started/installation/`}>
        SDK installation guide
      </a>
      . Set <code>PROMPTLY_API_KEY</code> and <code>DELIVERY_PROMPT_ID</code> on
      the server. Pass the prepared messages to the same model call as before.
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
      switching traffic. If retrieval fails, route the ticket to a person or use
      a previously approved response. Keep your existing fallback until you’ve
      tested that path. See{' '}
      <a href={`${docs}/guides/error-handling/`}>SDK error handling</a>.
    </p>
    <h2>3. Change the instruction without shipping code</h2>
    <p>
      In the draft, add “Ask for the order number so support can check the
      tracking.” Run the same ticket against both versions. Check that the new
      reply asks for the number and avoids inventing a delivery date. Include a
      second ticket that already contains the number to catch unnecessary
      questions.
    </p>
    <p>
      Publish when the replies meet your criteria. Fetch the same ID again and
      compare <code>prompt.version</code>. Check caches and any explicit version
      pin if the old reply persists. To reverse the edit, restore the earlier
      text as a draft and publish it again.
    </p>
    <h2>Try it locally</h2>
    <p>
      The <a href={sample}>runnable SDK example</a> uses a local server and
      fictional data. It shows which version the SDK reads at each step without
      calling a model. The <a href="/#example">interactive example</a> shows
      illustrative replies.
    </p>
    <p>
      Still choosing a workflow?{' '}
      <a href="/guides/prompt-cms-vs-git">Compare a prompt CMS with Git</a>.
    </p>
  </>
);

const DecisionGuide = () => (
  <>
    <p>
      Suppose support wants your assistant to ask for an order number when a
      delivery is late. The change is one sentence. Who can review that
      sentence, test it and put it live?
    </p>
    <h2>Four ways to ship the same change</h2>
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
      <a href="https://git-scm.com/docs/git-revert">reverting a Git commit</a>{' '}
      with loading an earlier version from a registry such as the{' '}
      <a href="https://mlflow.org/docs/latest/genai/prompt-registry/">
        MLflow Prompt Registry
      </a>
      .
    </p>
    <h2>When Git is enough</h2>
    <p>
      If prompts rarely change, everyone making edits works in Git and your
      tests run on each pull request, keep that workflow. A remote fetch adds a
      dependency and a failure mode. A change to required variables, tool
      permissions or output shape often needs an application release anyway.
    </p>
    <h2>When a prompt CMS helps</h2>
    <p>
      Consider a CMS when people who understand the customer problem wait on
      engineering for wording changes. Give them a way to preview the exact
      input, compare versions and decide who can publish. Keep input validation
      and code review for changes to the contract between prompt and app.
    </p>
    <p>
      Some registries also have editors. Compare the actual workflow by asking a
      teammate to change the delivery reply, check the live version and undo the
      edit. See <a href="/#example">how Promptly handles the example</a> and{' '}
      <a href={`${docs}/guides/fetching-prompts/`}>
        how version selection works
      </a>
      .
    </p>
    <h2>Start with one prompt</h2>
    <p>
      Choose a low-risk reply. Record how long it takes to get the next edit
      live and whether you can identify the exact instruction behind a response.
      Follow the <a href="/guides/move-prompts-out-of-code">migration guide</a>{' '}
      before moving other prompts.
    </p>
  </>
);

type ArticlePath = Exclude<MarketingPath, '/'>;
const articles = {
  '/contact': {
    title: 'Contact Promptly',
    description:
      'Get help with your Promptly workspace or ask about pricing and how your team can manage prompts together.',
    content: Contact,
  },
  '/security': {
    title: 'Workspace security',
    description:
      'Manage access to your prompts, protect API keys and control what connected agents can publish.',
    content: Security,
  },
  '/privacy': {
    title: 'Privacy and your data',
    description:
      'Learn what Promptly stores, how model tests and integrations use your data, and who to contact about your account.',
    content: Privacy,
  },
  '/terms': {
    title: 'Service terms and plan details',
    description:
      'How workspace access, publishing, subscriptions and model provider charges work in Promptly.',
    content: Terms,
  },
  '/guides/move-prompts-out-of-code': {
    title: 'How to move prompts out of code',
    description:
      'Move one hardcoded prompt into Promptly, fetch it with the TypeScript SDK and check a change before rolling it out.',
    content: MigrationGuide,
  },
  '/guides/prompt-cms-vs-git': {
    title: 'Prompt CMS vs Git',
    description:
      'Compare Git, shared libraries, registries and a prompt CMS by following a support reply from edit to release.',
    content: DecisionGuide,
  },
} satisfies Record<
  ArticlePath,
  { title: string; description: string; content: () => React.ReactNode }
>;

export const meta = ({ location }: Route.MetaArgs) => {
  const path = location.pathname as ArticlePath;
  const { title, description } = articles[path];
  return marketingMeta({
    path,
    title: path === '/contact' ? title : `${title} | Promptly`,
    description,
  });
};

const MarketingPage = () => {
  const { pathname } = useLocation();
  const {
    title,
    description,
    content: Content,
  } = articles[pathname as ArticlePath];
  return (
    <>
      <Navigation />
      <main className="mx-auto max-w-3xl px-5 pt-28 pb-20 sm:px-8 sm:pt-36">
        <article>
          <header className="border-b pb-8 mb-9">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-6xl">
              {title}
            </h1>
            <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
              {description}
            </p>
          </header>
          <div className="space-y-5 text-base leading-7 text-muted-foreground sm:text-[1.0625rem] sm:leading-8 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_p_a]:font-medium [&_p_a]:text-indigo-700 dark:[&_p_a]:text-indigo-300 [&_p_a]:underline [&_p_a]:underline-offset-4 [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:text-slate-100 [&_pre]:p-5 [&_pre]:text-sm [&_pre]:leading-6 [&_pre]:whitespace-pre-wrap [&_pre]:overflow-x-auto [&_code]:break-words [&_p_code]:text-[0.9em] [&_p_code]:text-foreground">
            <Content />
          </div>
        </article>
      </main>
      <FooterSection />
    </>
  );
};

export default MarketingPage;
