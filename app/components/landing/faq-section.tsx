import { IconChevronDown } from '@tabler/icons-react';
import { AnimatedWrapper } from './animated-wrapper';

const linkClass =
  'text-indigo-700 dark:text-indigo-300 underline underline-offset-4';

const faqs = [
  {
    question: 'What is a prompt CMS?',
    answer: (
      <>
        A prompt CMS stores AI prompts outside your codebase. It gives your team
        an editor, version history and a way to publish tested changes. Your app
        fetches the published instructions using a stable prompt ID. See{' '}
        <a className={linkClass} href="#example">
          how a support reply changes
        </a>
        .
      </>
    ),
  },
  {
    question: 'When should we keep prompts in Git?',
    answer: (
      <>
        Git works well when developers own every change and prompts ship
        alongside code. A CMS helps when writers or product managers need to
        test wording and publish independently. Compare{' '}
        <a className={linkClass} href="/guides/prompt-cms-vs-git">
          a prompt CMS and Git
        </a>
        .
      </>
    ),
  },
  {
    question: 'Do I need coding experience to use Promptly?',
    answer: (
      <>
        A developer connects your app. After that, you can{' '}
        <a className={linkClass} href="/guides/non-developers-edit-prompts">
          edit prompts in plain text
        </a>
        , fill in sample variables and test your changes in the editor.
      </>
    ),
  },
  {
    question: 'How does my app fetch a published prompt?',
    answer: (
      <>
        Install{' '}
        <a
          className={linkClass}
          href="https://www.npmjs.com/package/@promptlycms/prompts"
        >
          @promptlycms/prompts
        </a>{' '}
        and follow the{' '}
        <a
          className={linkClass}
          href="https://docs.promptlycms.com/getting-started/quick-start/"
        >
          TypeScript quick start
        </a>
        . For other languages, use the{' '}
        <a
          className={linkClass}
          href="https://docs.promptlycms.com/api/overview/"
        >
          REST API
        </a>
        . Keep your API key on the server.
      </>
    ),
  },
  {
    question: 'Can our AI agent work with the team?',
    answer: (
      <>
        Yes. Connect your agent using the Model Context Protocol (MCP) to work
        on the same drafts as your team. See which{' '}
        <a className={linkClass} href="https://docs.promptlycms.com/mcp/tools/">
          tools and permissions
        </a>{' '}
        it needs to preview, test and publish changes.
      </>
    ),
  },
  {
    question: 'Can I use Promptly for free?',
    answer: (
      <>
        Yes. The Free plan includes three prompts, one team member and 5,000 API
        calls each month. See{' '}
        <a className={linkClass} href="#pricing">
          plans and limits
        </a>
        .
      </>
    ),
  },
];

export const FAQSection = () => (
  <section id="faq" className="py-24 lg:py-32" aria-labelledby="faq-heading">
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
      <AnimatedWrapper className="text-center mb-16">
        <h2
          id="faq-heading"
          className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-4"
        >
          Frequently asked questions
        </h2>
        <p className="text-lg text-muted-foreground">
          Everything you need to know about Promptly.
        </p>
      </AnimatedWrapper>
      <AnimatedWrapper delay={200} className="w-full">
        {faqs.map(({ question, answer }) => (
          <details
            key={question}
            name="faq"
            className="group border-b border-border/50"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-left text-base font-medium [&::-webkit-details-marker]:hidden">
              {question}
              <IconChevronDown
                className="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-6 text-sm leading-relaxed text-muted-foreground">
              {answer}
            </p>
          </details>
        ))}
      </AnimatedWrapper>
    </div>
  </section>
);
