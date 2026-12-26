'use client';

import type { HTMLAttributes } from 'react';
import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';

import { cn } from '~/lib/utils';

export interface ArrowUpIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface ArrowUpIconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
}

const ArrowUpIcon = forwardRef<ArrowUpIconHandle, ArrowUpIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size = 16, ...props }, ref) => {
    const head = useRef<SVGPathElement>(null);
    const shaft = useRef<SVGPathElement>(null);

    const stopAnimation = useCallback(() => {
      for (const path of [head.current, shaft.current]) {
        for (const animation of path?.getAnimations() ?? []) animation.cancel();
      }
    }, []);

    const startAnimation = useCallback(() => {
      stopAnimation();
      const timing = {
        duration: 200,
        easing: 'ease-in-out',
        iterations: 2,
        direction: 'alternate' as const,
      };
      head.current?.animate(
        { transform: ['translateY(0)', 'translateY(3px)'] },
        timing,
      );
      shaft.current?.animate(
        { transform: ['scaleY(1)', 'scaleY(0.643)'] },
        timing,
      );
    }, [stopAnimation]);

    useImperativeHandle(ref, () => ({ startAnimation, stopAnimation }), [
      startAnimation,
      stopAnimation,
    ]);

    return (
      <div
        role="img"
        aria-label="Upgrade"
        className={cn('inline-flex', className)}
        onMouseEnter={ref ? onMouseEnter : startAnimation}
        onMouseLeave={ref ? onMouseLeave : stopAnimation}
        {...props}
      >
        <svg
          aria-hidden="true"
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
          width={size}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path ref={head} d="m5 12 7-7 7 7" />
          <path
            ref={shaft}
            d="M12 19V5"
            style={{ transformOrigin: '12px 19px' }}
          />
        </svg>
      </div>
    );
  },
);

ArrowUpIcon.displayName = 'ArrowUpIcon';

export { ArrowUpIcon };
