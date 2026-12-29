import { AsyncLocalStorage } from 'node:async_hooks';
import { createAuthMiddleware } from 'better-auth/api';

type Logout = { token?: string };
const pendingLogout = new AsyncLocalStorage<Logout>();

// Use the same signed cookie as Better Auth, even if its session lookup misses.
export const trackLogout = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== '/sign-out') return;
  const pending = pendingLogout.getStore();
  if (!pending) return;
  const token = await ctx.getSignedCookie(
    ctx.context.authCookies.sessionToken.name,
    ctx.context.secret,
  );
  if (token) pending.token = token;
});

export const confirmDeletion = (key: string) => {
  const pending = pendingLogout.getStore();
  if (pending?.token === key) pending.token = undefined;
};

export const signOut = async (
  cache: KVNamespace,
  perform: () => Promise<Response>,
) => {
  const pending: Logout = {};
  const response = await pendingLogout.run(pending, perform);
  if (!response.ok || !pending.token) return response;

  // Better Auth can swallow a failed list update or session deletion. Only
  // retry the current token, never overwrite the list of other sessions.
  try {
    await cache.delete(pending.token);
    return response;
  } catch {
    // Leave the signed cookie available for an explicit retry.
    const message = 'Could not log out. Please go back and try again.';
    return Response.json(
      { message },
      {
        status: 503,
        statusText: message,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
};
