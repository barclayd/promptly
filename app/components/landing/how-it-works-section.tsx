import type { ReactNode } from 'react';
import { workflowSteps } from '~/lib/landing-data';
import { AnimatedWrapper } from './animated-wrapper';
import {
  AnimatedVersionHistory,
  HowItWorksStep,
  StaticEditorWindow,
  StaticIdeWindow,
} from './how-it-works';

const docsLink =
  'text-indigo-600 dark:text-indigo-400 hover:underline font-medium';

const richDescriptions: Record<string, ReactNode> = {
  'Integrate once': (
    <>
      Use the{' '}
      <a
        href="https://docs.promptlycms.com/getting-started/quick-start/"
        target="_blank"
        rel="noopener noreferrer"
        className={docsLink}
      >
        TypeScript SDK
      </a>{' '}
      or the{' '}
      <a href="https://docs.promptlycms.com/api/overview/" className={docsLink}>
        REST API
      </a>{' '}
      to fetch your published prompt by ID.
    </>
  ),
};

export const HowItWorksSection = () => {
  return (
    <section
      id="developers"
      className="py-24 lg:py-32 bg-muted/30"
      aria-labelledby="how-it-works-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AnimatedWrapper className="text-center mb-16">
          <h2
            id="how-it-works-heading"
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-4"
          >
            How it works
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Publish a prompt, connect it to your app and test the next version.
          </p>
        </AnimatedWrapper>

        <div className="grid lg:grid-cols-3 gap-8 lg:gap-6">
          {workflowSteps.map((step, index) => (
            <HowItWorksStep
              key={step.step}
              step={step.step}
              title={step.title}
              description={richDescriptions[step.title] ?? step.description}
              isLastStep={index === workflowSteps.length - 1}
            >
              <StepVisual visual={step.visual} />
            </HowItWorksStep>
          ))}
        </div>
      </div>
    </section>
  );
};

const StepVisual = ({ visual }: { visual: string }) => {
  if (visual === 'editor') {
    return <StaticEditorWindow />;
  }

  if (visual === 'code') {
    return <StaticIdeWindow />;
  }

  // iterate - animated version history
  return <AnimatedVersionHistory />;
};
