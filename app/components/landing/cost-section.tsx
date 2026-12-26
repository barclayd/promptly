import {
  IconCalculator,
  IconChartBar,
  IconTrendingDown,
} from '@tabler/icons-react';
import { Badge } from '~/components/ui/badge';
import { AnimatedWrapper } from './animated-wrapper';

const costFeatures = [
  {
    icon: IconChartBar,
    title: 'Cost per call',
    description:
      'Estimate the cost of the input and output tokens for one reply.',
  },
  {
    icon: IconCalculator,
    title: 'Volume estimates',
    description:
      'Enter the number of replies you expect to generate each week.',
  },
  {
    icon: IconTrendingDown,
    title: 'Model comparison',
    description:
      'Switch models to see how a different token price changes the estimate.',
  },
];

export const CostSection = () => {
  return (
    <section
      className="py-24 lg:py-32 bg-muted/30"
      aria-labelledby="cost-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Content */}
          <AnimatedWrapper direction="left">
            <div className="space-y-6">
              <Badge
                variant="outline"
                className="px-3 py-1.5 bg-amber-500/10 border-amber-200 dark:border-amber-800"
              >
                <span className="text-amber-800 dark:text-amber-400">
                  Cost Management
                </span>
              </Badge>

              <h2
                id="cost-heading"
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
              >
                What will your prompt cost?
              </h2>

              <p className="text-lg text-muted-foreground leading-relaxed">
                Use the cost calculator in the editor to see how a longer prompt
                or a shorter reply changes your estimate. Try it with the number
                of requests your app handles in a week.
              </p>

              <div className="space-y-4 pt-4">
                {costFeatures.map((feature) => (
                  <div key={feature.title} className="flex items-start gap-4">
                    <div className="shrink-0 size-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                      <feature.icon className="size-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedWrapper>

          {/* Right: Dashboard mockup */}
          <AnimatedWrapper direction="right" delay={200}>
            <div className="relative overflow-hidden">
              <div className="rounded-2xl border border-border/50 bg-card shadow-2xl shadow-black/10 dark:shadow-black/30 overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
                  <h3 className="font-semibold">Example estimate</h3>
                  <span className="text-xs bg-muted rounded-md px-2 py-1 border-0 focus:ring-0">
                    7 days
                  </span>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 p-6 border-b border-border/50">
                  {[
                    { label: 'Est. cost', value: '$127.80', change: '-12%' },
                    { label: 'Model calls', value: '25,560', change: '+8%' },
                    { label: 'Cost/call', value: '$0.005', change: '-19%' },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <p className="text-xs text-muted-foreground mb-1">
                        {stat.label}
                      </p>
                      <p className="text-lg font-bold">{stat.value}</p>
                      <p
                        className={`text-xs ${
                          stat.change.startsWith('-')
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-800 dark:text-amber-400'
                        }`}
                      >
                        {stat.change}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Chart */}
                <div className="p-6">
                  <p className="text-xs text-muted-foreground mb-4">
                    Estimated daily cost
                  </p>
                  <div
                    className="flex items-end gap-2 h-32"
                    role="img"
                    aria-label="Illustrative daily costs from Monday to Sunday, ranging from $12.60 to $25.20"
                  >
                    {[35, 55, 40, 70, 45, 60, 50].map((height) => (
                      <div
                        key={height}
                        className="flex-1 rounded-t-md bg-gradient-to-t from-amber-500/60 to-amber-400/40"
                        style={{ height: `${height}%` }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between mt-2 text-[10px] text-muted-foreground">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                      (day) => (
                        <span key={day}>{day}</span>
                      ),
                    )}
                  </div>
                </div>

                {/* Top prompts */}
                <div className="px-6 pb-6">
                  <p className="text-xs text-muted-foreground mb-3">
                    Top prompts by estimated cost
                  </p>
                  <div className="space-y-2">
                    {[
                      { name: 'product-description', cost: '$45.20', pct: 35 },
                      { name: 'customer-support', cost: '$32.10', pct: 25 },
                      { name: 'email-generator', cost: '$28.50', pct: 22 },
                    ].map((prompt) => (
                      <div
                        key={prompt.name}
                        className="flex items-center gap-3"
                      >
                        <div className="flex-1">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-medium">{prompt.name}</span>
                            <span className="text-muted-foreground">
                              {prompt.cost}
                            </span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${prompt.pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Decorative elements */}
              <div
                className="absolute -top-6 -right-6 size-24 rounded-full bg-amber-500/10 blur-2xl"
                aria-hidden="true"
              />
              <div
                className="absolute -bottom-6 -left-6 size-32 rounded-full bg-orange-500/10 blur-2xl"
                aria-hidden="true"
              />
            </div>
          </AnimatedWrapper>
        </div>
      </div>
    </section>
  );
};
