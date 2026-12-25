import { createContext, type ReactNode, useContext, useState } from 'react';

type Pending = { start: () => void; stop: () => void };

// Keep the callback and its remaining delay together. Restarting an effect on
// every viewport change would reset the typing position and carousel slide.
export const createDemoClock = (running = false) => {
  const pending = new Set<Pending>();
  let elapsed = 0;
  let started = running ? 0 : null;
  const now = () =>
    elapsed + (started === null ? 0 : performance.now() - started);

  const setRunning = (play: boolean) => {
    if (play === (started !== null)) return;
    elapsed = now();
    started = play ? performance.now() : null;
    for (const task of pending) {
      if (play) task.start();
      else task.stop();
    }
  };

  const schedule = (callback: FrameRequestCallback, delay?: number) => {
    const due = now() + (delay ?? 0);
    let handle: number;
    const fire = () => {
      pending.delete(task);
      callback(now());
    };
    const task = {
      start: () => {
        handle =
          delay === undefined
            ? requestAnimationFrame(fire)
            : window.setTimeout(fire, Math.ceil(due - now()));
      },
      stop: () => {
        if (delay === undefined) cancelAnimationFrame(handle);
        else clearTimeout(handle);
      },
    };
    pending.add(task);
    if (started !== null) task.start();
    return () => {
      if (pending.delete(task) && started !== null) task.stop();
    };
  };

  const attach = (node: HTMLElement | null) => {
    if (!node) return;
    let visible = false;
    const sync = () => {
      const play = visible && !document.hidden;
      node.toggleAttribute('data-demo-paused', !play);
      setRunning(play);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      setRunning(false);
    };
  };

  return {
    attach,
    after: (callback: () => void, delay: number) => schedule(callback, delay),
    frame: (callback: FrameRequestCallback) => schedule(callback),
  };
};

// NumberTicker also runs outside the marketing demos, in app dialogs.
const Clock = createContext(createDemoClock(true));
export const useDemoClock = () => useContext(Clock);

export const DemoRegion = ({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) => {
  const [clock] = useState(createDemoClock);
  return (
    <Clock value={clock}>
      <div ref={clock.attach} className={className}>
        {children}
      </div>
    </Clock>
  );
};
