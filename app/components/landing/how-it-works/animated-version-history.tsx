import { useEffect, useState } from 'react';
import { cn } from '~/lib/utils';
import { createDemoClock } from '../demo-clock';

const VERSIONS = [
  { version: 'v1.0.0', time: '2 days ago', isLatest: false },
  { version: 'v1.1.0', time: 'Yesterday', isLatest: false },
  { version: 'v1.2.0', time: 'Just now', isLatest: true },
];

const VERSION_DELAY = 300; // ms between each version appearing

export const AnimatedVersionHistory = () => {
  const [clock] = useState(createDemoClock);
  const [visibleVersions, setVisibleVersions] = useState<number>(0);
  const [showLivePulse, setShowLivePulse] = useState(false);

  useEffect(() => {
    const cancel = VERSIONS.map((_, index) =>
      clock.after(
        () => setVisibleVersions(index + 1),
        VERSION_DELAY * (index + 1),
      ),
    );
    cancel.push(
      clock.after(
        () => setShowLivePulse(true),
        VERSION_DELAY * VERSIONS.length + 200,
      ),
    );
    return () => {
      for (const stop of cancel) stop();
    };
  }, [clock]);

  return (
    <div
      ref={clock.attach}
      className="rounded-xl border border-border/50 bg-card shadow-lg overflow-hidden"
    >
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Version History
          </span>
          <span
            className={cn(
              'text-[10px] text-emerald-700 dark:text-emerald-400 font-medium px-1.5 py-0.5 rounded',
              showLivePulse && 'animate-live-pulse',
            )}
          >
            Live
          </span>
        </div>
        <div className="space-y-2">
          {VERSIONS.map((v, index) => {
            const isVisible = index < visibleVersions;
            const isLatestVisible = v.isLatest && isVisible;

            return (
              <div
                key={v.version}
                className={cn(
                  'flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all',
                  isLatestVisible
                    ? 'bg-emerald-500/10 border border-emerald-500/20'
                    : 'bg-muted/50',
                  isVisible && 'animate-version-slide-in',
                )}
                style={{
                  animationDelay: isVisible ? '0ms' : undefined,
                }}
              >
                <span
                  className={cn(
                    isLatestVisible
                      ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                      : 'text-muted-foreground',
                  )}
                >
                  {v.version}
                </span>
                <span className="text-muted-foreground">{v.time}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
