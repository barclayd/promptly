import { createContext } from 'react-router';

const emptyOffsets = {
  handlerMs: null,
  authMs: null,
  sessionMs: null,
  sessionEndMs: null,
  batchMs: null,
  batchEndMs: null,
  orgEndMs: null,
  renderMs: null,
  shellMs: null,
};

// Workers freeze Date.now() between I/O events. These offsets locate waits,
// not CPU costs. Compare with the same invocation's CPU and wall time in Tail.
export const startDashboardTiming = (
  request: Request,
  url: URL,
  firstFetch: boolean,
) => {
  if (
    request.method !== 'GET' ||
    url.pathname !== '/dashboard' ||
    !/^[a-f0-9]{32}$/.test(
      request.headers.get('x-promptly-runtime-check') ?? '',
    )
  ) {
    return null;
  }

  const startMs = Date.now();
  const offsets: Record<keyof typeof emptyOffsets, number | null> = {
    ...emptyOffsets,
  };
  let sqlMs: number | null = null;
  let attempts: number | null = null;
  let fallback: boolean | null = null;
  return {
    mark: (key: keyof typeof offsets) => {
      offsets[key] = Date.now() - startMs;
    },
    recordBatch: (results: D1Result[]) => {
      for (const { meta } of results) {
        const duration = meta?.timings?.sql_duration_ms ?? meta?.duration;
        if (typeof duration === 'number') sqlMs = (sqlMs ?? 0) + duration;
        if (typeof meta?.total_attempts === 'number') {
          attempts = Math.max(attempts ?? 0, meta.total_attempts);
        }
      }
    },
    endBatch: (usedFallback: boolean) => {
      offsets.batchEndMs = Date.now() - startMs;
      fallback = usedFallback;
    },
    finish: (status: number) => {
      try {
        console.info(
          JSON.stringify({
            event: 'dashboard-timing',
            startMs,
            firstFetch,
            ...offsets,
            sqlMs,
            attempts,
            fallback,
            responseMs: Date.now() - startMs,
            status,
          }),
        );
      } catch {
        // A diagnostic must never prevent the response from being returned.
      }
    },
  };
};

export const dashboardTimingContext =
  createContext<ReturnType<typeof startDashboardTiming>>(null);
