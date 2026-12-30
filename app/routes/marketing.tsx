import { IconArrowUpRight } from '@tabler/icons-react';
import { useLocation } from 'react-router';
import { FooterSection } from '~/components/landing/footer-section';
import { Navigation } from '~/components/landing/navigation';
import { Button } from '~/components/ui/button';
import {
  type GuidePath,
  type MarketingPath,
  marketingMeta,
  type ResourcePath,
} from '~/lib/marketing';
import type { Route } from './+types/marketing';

const docs = 'https://docs.promptlycms.com';
const email = 'enquiries@danbarclay.dev';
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
    <h2>Sharing and voting</h2>
    <p>
      Anyone with a private review link can read the shared comparison while it
      is active. Remove customer details before sharing. Workspace admins can
      read private votes and comments until expiry or revocation. A cookie
      limited to the review path helps prevent repeat votes. Approved public
      collections can be indexed and embedded on other sites. In the weekly
      challenge, choosing a reply stays in your browser. Submitting a vote adds
      to a count for that example and reply.
    </p>
    <h2>Optional analytics</h2>
    <p>
      Analytics are off by default. If you opt in through Analytics preferences
      in the footer, a first-party cookie stores the public page where you opted
      in and a traffic source for seven days. For selected sources such as
      GitHub or n8n we store the service name. We discard full referrers and
      campaign text. We use these to count visits and clicks on sign-up and
      sales links. The cookie also remembers the first free tool you use or
      start signing up from after opting in. If you sign up before the cookie
      expires, we save that tool’s name with your account to measure whether you
      publish your first prompt within seven days of signing up. If you create a
      workspace while the cookie is active, we save the source and page to
      measure whether anyone in the workspace publishes in its first week. We
      exclude tool inputs, prompt text, search queries and API keys.
    </p>
    <p>
      Untick the box in the footer to remove the cookie and stop recording new
      visits, tool use and sign-up sources. Contact us if you want previously
      saved account information removed.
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

type ArticlePath = Exclude<
  MarketingPath,
  '/' | '/demo' | '/guides' | GuidePath | ResourcePath
>;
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
