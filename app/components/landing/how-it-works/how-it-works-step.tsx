import { IconArrowRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { AnimatedWrapper } from '../animated-wrapper';

type HowItWorksStepProps = {
  step: number;
  title: string;
  description: ReactNode;
  children: ReactNode;
  isLastStep?: boolean;
};

export const HowItWorksStep = ({
  step,
  title,
  description,
  children,
  isLastStep = false,
}: HowItWorksStepProps) => {
  return (
    <AnimatedWrapper className="relative overflow-hidden">
      {/* Connector line (desktop only) - hidden on last step */}
      {!isLastStep && (
        <div className="hidden lg:block absolute top-12 left-full w-6 h-0.5 bg-gradient-to-r from-border to-transparent z-10">
          <IconArrowRight className="absolute -right-1 -top-[7px] size-4 text-muted-foreground/50" />
        </div>
      )}

      <div className="h-full flex flex-col">
        <div className="flex items-center gap-4 mb-6">
          <div className="size-10 rounded-full bg-gradient-to-br from-indigo-700 to-purple-700 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-indigo-500/25">
            {step}
          </div>
          <h3 className="text-xl font-semibold">{title}</h3>
        </div>
        <div className="mb-6 flex-1 max-w-full">{children}</div>
        <p className="text-muted-foreground leading-relaxed">{description}</p>
      </div>
    </AnimatedWrapper>
  );
};
