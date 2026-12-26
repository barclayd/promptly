import {
  IconBriefcase,
  IconCheck,
  IconCode,
  IconPencil,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Badge } from '~/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { AnimatedWrapper } from './animated-wrapper';
import { CollaborativeEditorDemo } from './collaborative-editor-demo';
import { DemoRegion } from './demo-clock';
import { MultiLanguageIdeDemo } from './multi-language-ide-demo';

const solutionTabs = [
  {
    value: 'editors',
    label: 'For Editors',
    icon: IconPencil,
    badge: 'No code',
    headline: 'Write prompts like documents',
    description:
      'Refine the instructions your model reads. Try a few different customer requests to check where the wording works and where it needs another pass.',
    benefits: [
      'Add variables to a prompt',
      'Test a draft with sample inputs',
      'Edit a shared draft with your team',
      'Compare versions before publishing',
    ],
  },
  {
    value: 'developers',
    label: 'For Developers',
    icon: IconCode,
    badge: 'TypeScript',
    headline: 'Keep a stable prompt ID in your app',
    description: (
      <>
        Generate types for your template variables and fetch a version with the{' '}
        <a
          href="https://docs.promptlycms.com/guides/fetching-prompts/"
          className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
        >
          TypeScript SDK
        </a>
        .
      </>
    ),
    benefits: [
      'Get autocomplete for template variables',
      'Pass model settings to the Vercel AI SDK',
      'Validate prompt inputs with Zod schemas',
      'Pin a version for a repeatable test',
    ],
  },
  {
    value: 'business',
    label: 'For Business',
    icon: IconBriefcase,
    badge: 'Insights',
    headline: 'Estimate the cost of each reply',
    description:
      'Test a support ticket with your team. Use the token counts and your chosen model’s rates to estimate what a month of replies could cost.',
    benefits: [
      'Review a shared draft',
      'Compare replies on the same ticket',
      'Check input and output costs',
      'Estimate costs at different volumes',
    ],
  },
];

export const SolutionSection = () => {
  const [activeTab, setActiveTab] = useState('editors');

  return (
    <section
      id="features"
      className="py-24 lg:py-32 overflow-hidden"
      aria-labelledby="solution-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AnimatedWrapper className="text-center mb-16">
          <Badge
            variant="outline"
            className="mb-4 px-3 py-1.5 bg-emerald-500/10 border-emerald-200 dark:border-emerald-800"
          >
            <span className="text-emerald-700 dark:text-emerald-400">
              The solution
            </span>
          </Badge>
          <h2
            id="solution-heading"
            className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight mb-4"
          >
            Prompts deserve their own home
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Writers, developers and product managers work on the same prompts.
          </p>
        </AnimatedWrapper>

        <AnimatedWrapper delay={200}>
          <Tabs
            defaultValue="editors"
            className="w-full"
            onValueChange={setActiveTab}
          >
            <TabsList className="w-full max-w-md mx-auto grid grid-cols-3 h-auto p-1 mb-12">
              {solutionTabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  aria-label={tab.label}
                  className="flex min-h-11 items-center gap-2 py-2.5 data-[state=active]:shadow-md"
                >
                  <tab.icon aria-hidden="true" className="size-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {solutionTabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value}>
                <div className="grid lg:grid-cols-2 gap-12 items-center">
                  {/* Left: Content */}
                  <div className="space-y-6">
                    <Badge
                      variant="secondary"
                      className="text-xs font-medium px-2.5 py-1"
                    >
                      {tab.badge}
                    </Badge>
                    <h3 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight leading-tight break-words hyphens-auto">
                      {tab.headline}
                    </h3>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                      {tab.description}
                    </p>
                    <ul className="space-y-3">
                      {tab.benefits.map((benefit) => (
                        <li key={benefit} className="flex items-center gap-3">
                          <div className="shrink-0 size-5 rounded-full bg-emerald-500/10 flex items-center justify-center">
                            <IconCheck className="size-3 text-emerald-500" />
                          </div>
                          <span className="text-foreground/80">{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Right: Visual */}
                  <DemoRegion className="relative w-full min-w-0 overflow-hidden">
                    <TabVisual
                      tab={tab.value}
                      isActive={activeTab === tab.value}
                    />
                  </DemoRegion>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </AnimatedWrapper>
      </div>
    </section>
  );
};

const TabVisual = ({ tab, isActive }: { tab: string; isActive: boolean }) => {
  if (tab === 'editors') {
    return <CollaborativeEditorDemo isVisible={isActive} />;
  }

  if (tab === 'developers') {
    return <MultiLanguageIdeDemo isVisible={isActive} />;
  }

  return (
    <div className="rounded-2xl border border-border/50 bg-card shadow-xl shadow-black/5 dark:shadow-black/20 overflow-hidden">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Example cost estimate</span>
          <span className="text-xs text-muted-foreground">10,000 replies</span>
        </div>
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-bold">$12.50</p>
              <p className="text-sm text-muted-foreground">Estimated total</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                $0.00125
              </p>
              <p className="text-xs text-muted-foreground">per reply</p>
            </div>
          </div>
          {/* Mini chart visualization */}
          <div aria-hidden="true" className="flex items-end gap-1 h-16">
            {[40, 65, 45, 80, 55, 70, 50].map((height) => (
              <div
                key={height}
                className="flex-1 rounded-t bg-indigo-500/20 dark:bg-indigo-400/20"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
