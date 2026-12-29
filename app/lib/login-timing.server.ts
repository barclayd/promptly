import { AsyncLocalStorage } from 'node:async_hooks';
import type { LogEvent } from 'kysely';

// The login auth instance is cached. Keep its first query per sign-in.
type LoginTiming = { first?: { endMs: number; durationMs: number } };
const loginTiming = new AsyncLocalStorage<LoginTiming>();

export const recordLoginQuery = ({ queryDurationMillis }: LogEvent) => {
  const timing = loginTiming.getStore();
  if (timing && !timing.first) {
    timing.first = {
      endMs: performance.now(),
      durationMs: queryDurationMillis,
    };
  }
};

export const timePasswordLogin = async (
  request: Request,
  startMs: number,
  bodyMs: number,
  signIn: () => Promise<Response>,
) => {
  const timing: LoginTiming = {};
  const signInStart = performance.now();
  try {
    return await loginTiming.run(timing, signIn);
  } finally {
    const endMs = performance.now();
    if (
      endMs - startMs >= 500 ||
      /^[a-f0-9]{32}$/.test(
        request.headers.get('x-promptly-runtime-check') ?? '',
      )
    ) {
      // Worker clocks advance on I/O. Kysely measures the entire driver call.
      const { first } = timing;
      try {
        console.info(
          JSON.stringify({
            event: 'login-timing',
            bodyMs,
            setupMs: signInStart - startMs - bodyMs,
            beforeFirstQueryMs: first
              ? first.endMs - signInStart - first.durationMs
              : null,
            firstQueryMs: first?.durationMs ?? null,
            afterFirstQueryMs: first ? endMs - first.endMs : null,
            signInMs: endMs - signInStart,
          }),
        );
      } catch {
        // Timing must never interrupt sign-in.
      }
    }
  }
};
