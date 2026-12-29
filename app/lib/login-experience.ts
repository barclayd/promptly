type Outcome = 'ready' | 'rejected' | 'unavailable' | 'interrupted' | 'timeout';
type Attempt = {
  actionMs: number;
  elapsed: () => number;
  finish: (outcome: Outcome) => void;
};

// Only one visible, same-document password login can own the timer. No
// identifier or storage is needed to link submission to the dashboard.
let pending: Attempt | undefined;

const optedOut = () =>
  navigator.doNotTrack === '1' ||
  ('globalPrivacyControl' in navigator &&
    navigator.globalPrivacyControl === true);

const round = (ms: number) => Math.min(60_000, Math.round(ms / 10) * 10);

const dashboardDuration = (start: number) => {
  try {
    const target = `${location.origin}/dashboard.data`;
    const entry = performance
      .getEntriesByType('resource')
      .findLast(
        (item) =>
          item.startTime >= start &&
          (item.name === target || item.name.startsWith(`${target}?`)),
      );
    if (entry) return round(entry.duration);
  } catch {
    // Resource Timing may be unavailable or full.
  }
  return -1;
};

export const startLogin = () => {
  pending?.finish('interrupted');
  if (document.hidden || optedOut()) return;
  const start = performance.now();
  const interrupt = () => attempt.finish('interrupted');
  const unavailable = () => {
    if (attempt.actionMs >= 0 && location.pathname === '/dashboard')
      attempt.finish('unavailable');
  };
  const ready = () => {
    if (attempt.actionMs >= 0 && location.pathname === '/dashboard')
      attempt.finish('ready');
  };
  const timeout = window.setTimeout(() => attempt.finish('timeout'), 30_000);
  const attempt: Attempt = {
    actionMs: -1,
    elapsed: () => round(performance.now() - start),
    finish: (outcome) => {
      if (pending !== attempt) return;
      pending = undefined;
      clearTimeout(timeout);
      window.removeEventListener('promptly:dashboard', ready);
      window.removeEventListener('promptly:dashboard-error', unavailable);
      document.removeEventListener('visibilitychange', interrupt);
      window.removeEventListener('pagehide', interrupt);
      if (optedOut()) return;
      try {
        void fetch('/api/diagnostics/login', {
          method: 'POST',
          credentials: 'omit',
          mode: 'same-origin',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify([
            outcome,
            attempt.actionMs,
            attempt.elapsed(),
            outcome === 'ready' ? dashboardDuration(start) : -1,
          ]),
        }).catch(() => {});
      } catch {
        // Never retry or interfere with sign-in if diagnostics are blocked.
      }
    },
  };
  pending = attempt;
  window.addEventListener('promptly:dashboard', ready);
  window.addEventListener('promptly:dashboard-error', unavailable);
  document.addEventListener('visibilitychange', interrupt);
  window.addEventListener('pagehide', interrupt);
};

export const currentLogin = () => pending;

// The workspace loader may redirect to an invitation or email verification.
// Check the new URL after React has committed the route and removed the form.
export const watchLoginForm = (form: HTMLFormElement | null) => {
  if (!form) return;
  return () => {
    const attempt = pending;
    if (!attempt) return;
    queueMicrotask(() => {
      if (!form.isConnected && location.pathname !== '/dashboard') {
        attempt.finish('interrupted');
      }
    });
  };
};
