import { useEffect, useRef, useState } from 'react';
import { useDemoClock } from '../../demo-clock';

type NumberTickerProps = {
  value: number;
  from?: number;
  delay?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
};

export const NumberTicker = ({
  value,
  from = 0,
  delay = 0,
  duration = 1000,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: NumberTickerProps) => {
  const clock = useDemoClock();
  const [displayValue, setDisplayValue] = useState(from);
  const cancelFrame = useRef<(() => void) | null>(null);
  const cancelDelay = useRef<(() => void) | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const startValueRef = useRef(from);
  const isFirstRender = useRef(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: displayValue is intentionally captured at effect start to animate from current value
  useEffect(() => {
    startValueRef.current = displayValue;
    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out cubic
      const eased = 1 - (1 - progress) ** 3;
      const currentValue =
        startValueRef.current + (value - startValueRef.current) * eased;

      setDisplayValue(currentValue);

      if (progress < 1) {
        cancelFrame.current = clock.frame(animate);
      }
    };

    const startAnimation = () => {
      cancelFrame.current = clock.frame(animate);
    };

    // Only apply delay on first render
    if (isFirstRender.current && delay > 0) {
      isFirstRender.current = false;
      cancelDelay.current = clock.after(startAnimation, delay);
    } else {
      isFirstRender.current = false;
      startAnimation();
    }

    return () => {
      cancelFrame.current?.();
      cancelDelay.current?.();
    };
  }, [clock, value, duration, delay]);

  const formattedValue = displayValue.toFixed(decimals);
  const formattedFinalValue = value.toFixed(decimals);

  return (
    <span className={className}>
      {/* SEO-friendly final value - visible to crawlers/screen readers */}
      <span className="sr-only">
        {prefix}
        {formattedFinalValue}
        {suffix}
      </span>
      {/* Animated value - visible to users */}
      <span aria-hidden="true">
        {prefix}
        {formattedValue}
        {suffix}
      </span>
    </span>
  );
};
