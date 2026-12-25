import { IconArrowRight } from '@tabler/icons-react';
import { Button } from '~/components/ui/button';
import { DemoRegion } from './demo-clock';
import { HeroDemoStack } from './hero-demo/hero-demo-stack';

export const HeroSection = () => {
  return (
    <section className="relative min-h-[90svh] flex items-center pt-12 sm:pt-16 overflow-hidden">
      {/* Background gradient mesh */}
      <div
        className="absolute inset-0 -z-10 overflow-hidden pointer-events-none"
        aria-hidden="true"
      >
        <div className="absolute top-0 left-1/4 w-[min(600px,80vw)] h-[min(600px,80vw)] bg-indigo-500/20 rounded-full blur-[128px] dark:bg-indigo-500/10" />
        <div className="absolute bottom-0 right-1/4 w-[min(500px,70vw)] h-[min(500px,70vw)] bg-purple-500/20 rounded-full blur-[128px] dark:bg-purple-500/10" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(800px,100%)] h-[min(800px,100%)] bg-pink-500/10 rounded-full blur-[128px] dark:bg-pink-500/5" />
      </div>

      {/* Subtle grid pattern */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-[0.015] dark:opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px),
                           linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
          backgroundSize: '64px 64px',
        }}
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-32">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Copy */}
          <div className="flex flex-col gap-5 sm:gap-8">
            <h1 className="text-[clamp(2rem,9.5vw,3rem)] lg:text-[clamp(3.2rem,5vw,4.25rem)] font-bold tracking-tight leading-[1.08]">
              <span className="inline-block">The prompt CMS</span>{' '}
              <span className="inline-block">for teams</span>{' '}
              <span className="inline-block bg-gradient-to-r from-indigo-700 via-purple-700 to-pink-700 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                building with AI
              </span>
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
              Developers connect your app once. Then your whole team can edit,
              test and publish prompts together without redeploying the app.
            </p>
            <div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4">
                <Button
                  size="lg"
                  asChild
                  className="group shadow-lg shadow-primary/15 dark:shadow-none text-base"
                >
                  <a href="https://app.promptlycms.com/sign-up">
                    Start free
                    <IconArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </a>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="text-base"
                >
                  <a href="#example">See a prompt change go live</a>
                </Button>
              </div>
              <p className="text-sm text-muted-foreground mt-2 sm:mt-3">
                No credit card required.
              </p>
            </div>
          </div>

          {/* Right: Animated Demo Stack */}
          <div className="min-w-0 lg:pl-8">
            <DemoRegion className="relative">
              <HeroDemoStack className="w-full max-w-xl mx-auto lg:mx-0" />
              {/* Decorative elements */}
              <div
                className="absolute -top-8 -left-8 size-16 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 blur-xl"
                aria-hidden="true"
              />
              <div
                className="absolute -bottom-8 -right-8 size-24 rounded-full bg-gradient-to-br from-pink-500/20 to-orange-500/20 blur-xl"
                aria-hidden="true"
              />
            </DemoRegion>
          </div>
        </div>
      </div>
    </section>
  );
};
