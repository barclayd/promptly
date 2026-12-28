import { IconArrowRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { features } from '~/lib/landing-data';
import { composerExampleUrl } from '~/lib/marketing';
import { AnimatedWrapper } from './animated-wrapper';
import { FeatureCard } from './feature-card';

const docsLink =
  'text-indigo-600 dark:text-indigo-400 hover:underline font-medium';

const richDescriptions: Record<string, ReactNode> = {
  'Developer SDK': (
    <>
      Fetch prompts by ID with the{' '}
      <a
        href="https://docs.promptlycms.com/guides/fetching-prompts/"
        className={docsLink}
      >
        TypeScript SDK
      </a>{' '}
      or use the{' '}
      <a href="https://docs.promptlycms.com/api/overview/" className={docsLink}>
        REST API
      </a>{' '}
      from any language.
    </>
  ),
  Composers: (
    <>
      Build a document from reusable text and prompt outputs.{' '}
      <a href={composerExampleUrl} className={docsLink}>
        Preview a two-prompt email
      </a>
      .
    </>
  ),
};

export const FeaturesGridSection = () => {
  return (
    <section className="py-24 lg:py-32" aria-labelledby="features-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AnimatedWrapper className="text-center mb-16">
          <h2
            id="features-heading"
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-4"
          >
            Everything you need
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Manage prompt versions, model settings and test inputs in one
            workspace.
          </p>
          <a
            href="https://docs.promptlycms.com/getting-started/quick-start/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline mt-3"
          >
            Developer SDK <IconArrowRight className="size-3.5" />
          </a>
        </AnimatedWrapper>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <AnimatedWrapper key={feature.title} delay={index * 100}>
              <FeatureCard
                icon={feature.icon}
                title={feature.title}
                description={
                  richDescriptions[feature.title] ?? feature.description
                }
                badge={feature.badge}
              />
            </AnimatedWrapper>
          ))}
        </div>
      </div>
    </section>
  );
};
