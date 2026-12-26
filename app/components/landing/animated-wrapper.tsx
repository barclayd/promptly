import type { ReactNode } from 'react';
import { useInView } from '~/hooks/use-in-view';
import { cn } from '~/lib/utils';

const offsets = {
  up: 'motion-safe:translate-y-2',
  left: 'motion-safe:-translate-x-2',
  right: 'motion-safe:translate-x-2',
};

type AnimatedWrapperProps = {
  children: ReactNode;
  direction?: keyof typeof offsets;
  delay?: number;
  className?: string;
  aboveFold?: boolean;
};

// Keep content visible in the static HTML. Only offscreen sections move
// into place on scroll, and only when the visitor allows motion.
export const AnimatedWrapper = ({
  children,
  direction = 'up',
  delay = 0,
  className,
  aboveFold = false,
}: AnimatedWrapperProps) => {
  const { ref, isInView } = useInView({ initiallyVisible: aboveFold });

  if (aboveFold) return <div className={className}>{children}</div>;

  return (
    <div
      ref={ref}
      className={cn(
        'motion-safe:transition-transform motion-safe:duration-500',
        !isInView && offsets[direction],
        className,
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};
