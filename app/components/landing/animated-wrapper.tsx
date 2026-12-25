import type { ReactNode } from 'react';
import { useInView } from '~/hooks/use-in-view';
import { cn } from '~/lib/utils';

type AnimatedWrapperProps = {
  children: ReactNode;
  delay?: number;
  className?: string;
};

// Keep the content visible throughout, including in the static HTML.
// IntersectionObserver only enhances it with a small movement.
export const AnimatedWrapper = ({
  children,
  delay = 0,
  className,
}: AnimatedWrapperProps) => {
  const { ref, isInView } = useInView();

  return (
    <div
      ref={ref}
      className={cn(
        'motion-safe:transition-transform motion-safe:duration-500',
        !isInView && 'motion-safe:translate-y-2',
        className,
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};
