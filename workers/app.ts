import { betterAuth } from 'better-auth';
import { organization } from 'better-auth/plugins';
import { CamelCasePlugin, Kysely } from 'kysely';
import { D1Dialect } from 'kysely-d1';
import { createRequestHandler, RouterContextProvider } from 'react-router';
import { cloudflareContext } from '~/context';
import { marketingEvent } from '~/lib/acquisition.server';
import { maintainAuthoring } from '~/lib/authoring/outbox.server';
import {
  dashboardTimingContext,
  startDashboardTiming,
} from '~/lib/dashboard-timing.server';
import { isMarketingPath, marketingOrigin } from '~/lib/marketing';
import { isMcpEnabled, isMcpProtocolPath } from '~/lib/mcp/config.server';
import { handleMcpOAuth } from '~/lib/mcp/oauth.server';
import { cleanupMcpTestRuns } from '~/lib/mcp/test-runs.server';
import {
  getAuthorizedPresenceDocument,
  getPresenceDocumentId,
  isTrustedPresenceOrigin,
} from '~/lib/presence-auth.server';
import { challengeFeed, recordReplyVote } from '~/lib/reply-votes.server';
import { cleanupReviews } from '~/lib/sharing.server';
import {
  isPublicSharing,
  sharingOrigin,
  sharingResponse,
} from '~/lib/sharing-paths';
import { retryMissingAsset } from './asset-retry';
import { loginExperience } from './login-experience';

export { PresenceRoom } from './presence-room';

type Database = Record<string, string>;

// Module-level cache for the worker entry point auth instance
const createWorkerAuth = (env: Env) =>
  betterAuth({
    secondaryStorage: {
      get: async (key) => (await env.AUTH_CACHE.get(key)) ?? null,
      set: async (key, value, ttl) => {
        await env.AUTH_CACHE.put(key, value, {
          expirationTtl: Math.max(ttl ?? 60, 60),
        });
      },
      delete: async (key) => {
        await env.AUTH_CACHE.delete(key);
      },
      getAndDelete: async (key) => {
        const value = await env.AUTH_CACHE.get(key);
        if (value !== null) await env.AUTH_CACHE.delete(key);
        return value;
      },
      increment: async (key, ttl) => {
        const next = Number((await env.AUTH_CACHE.get(key)) ?? 0) + 1;
        await env.AUTH_CACHE.put(key, String(next), {
          expirationTtl: Math.max(ttl, 60),
        });
        return next;
      },
    },
    emailAndPassword: { enabled: true },
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.BETTER_AUTH_URL],
    secret: env.BETTER_AUTH_SECRET,
    database: {
      db: new Kysely<Database>({
        dialect: new D1Dialect({ database: env.promptly }),
        plugins: [new CamelCasePlugin()],
      }),
      type: 'sqlite',
    },
    advanced: {
      database: { validateSchema: false },
    },
    plugins: [organization()],
  });

let cachedWorkerAuth: ReturnType<typeof createWorkerAuth> | null = null;
let cachedWorkerSecret: string | null = null;

const getAuth = (env: Env) => {
  if (cachedWorkerAuth && cachedWorkerSecret === env.BETTER_AUTH_SECRET) {
    return cachedWorkerAuth;
  }

  cachedWorkerAuth = createWorkerAuth(env);
  cachedWorkerSecret = env.BETTER_AUTH_SECRET;
  return cachedWorkerAuth;
};

const handlePresenceWebSocket = async (
  request: Request,
  env: Env,
): Promise<Response | null> => {
  const url = new URL(request.url);

  // Check if this is a presence WebSocket request
  if (
    !url.pathname.startsWith('/api/presence/') ||
    request.headers.get('Upgrade') !== 'websocket'
  ) {
    return null;
  }

  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET' },
    });
  }

  const documentId = getPresenceDocumentId(url.pathname);
  if (!documentId) {
    return new Response('Invalid document ID', { status: 400 });
  }

  if (!isTrustedPresenceOrigin(request, env.BETTER_AUTH_URL)) {
    return new Response('Forbidden', { status: 403 });
  }

  // Validate session using Better Auth
  const auth = getAuth(env);
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });

  if (!session?.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const document = await getAuthorizedPresenceDocument(
    env.promptly,
    session.user.id,
    documentId,
  );
  if (!document) {
    return new Response('Not Found', { status: 404 });
  }

  const roomId = env.PRESENCE_ROOM.idFromName(document.id);
  const room = env.PRESENCE_ROOM.get(roomId);

  // Pass user info via URL query params (more reliable for WebSocket upgrade than headers)
  const doUrl = new URL(request.url);
  doUrl.searchParams.set('userId', session.user.id);
  doUrl.searchParams.set('userName', session.user.name);
  doUrl.searchParams.set('userEmail', session.user.email);
  doUrl.searchParams.set('userImage', session.user.image || '');

  // Forward the original request with user info in URL
  // CRITICAL: Pass the original request to preserve WebSocket upgrade properties
  const doRequest = new Request(doUrl.toString(), request);

  return room.fetch(doRequest);
};

const requestHandler = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
);

const PROBE_PATTERNS = [
  '.env',
  '.git',
  'wp-admin',
  'wp-login',
  '.php',
  'xmlrpc',
];

let firstFetch = true;

export default {
  scheduled: async (_controller, env, ctx) => {
    ctx.waitUntil(maintainAuthoring(env));
    ctx.waitUntil(cleanupMcpTestRuns(env.promptly));
    ctx.waitUntil(cleanupReviews(env.promptly));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const timing = startDashboardTiming(request, url, firstFetch);
    firstFetch = false;

    // The HTTP www route otherwise has no origin. Keep path and query
    // intact, even for paths beginning with two slashes.
    if (url.hostname === 'www.promptlycms.com') {
      url.protocol = 'https:';
      url.host = new URL(marketingOrigin).host;
      url.port = '';
      return Response.redirect(url.href, 301);
    }

    if (url.pathname === '/api/diagnostics/login') {
      return loginExperience(request, url);
    }

    if (/^\/api\/marketing\/(entry|signup|sales)$/.test(url.pathname)) {
      return marketingEvent(request, url.pathname);
    }

    if (
      url.pathname === '/api/challenge/feed.xml' &&
      ['GET', 'HEAD'].includes(request.method)
    )
      return challengeFeed();
    if (url.pathname.startsWith('/api/challenge/')) {
      return recordReplyVote(request, env.promptly);
    }

    // Reject bot/security probes early to save CPU
    if (PROBE_PATTERNS.some((p) => url.pathname.includes(p))) {
      return new Response('Not Found', { status: 404 });
    }

    if (
      url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/app-retry/')
    ) {
      const response = await retryMissingAsset(request.method, url);
      if (response) return response;
    }

    if (isMcpProtocolPath(url.pathname)) {
      if (!isMcpEnabled(env)) return new Response('Not Found', { status: 404 });
      return handleMcpOAuth(request, env, ctx);
    }

    // App pages default to noindex. Only the moderated collection routes
    // can opt in to indexing below, after the handler succeeds.
    // Headers (not <meta>) keep this invisible to the prerender pipeline that
    // builds the static landing page deployed to promptlycms.com.
    const isAppHost = url.hostname.startsWith('app.');
    const withNoIndex = (response: Response): Response => {
      if (!isAppHost) return response;
      const headers = new Headers(response.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    };

    // Public documents live on Pages, including the policies previously
    // linked relative to the sign-up and login routes.
    if (isAppHost && (request.method === 'GET' || request.method === 'HEAD')) {
      if (url.pathname === '/robots.txt') {
        return new Response(
          `User-agent: *\nDisallow: /api/\nSitemap: ${sharingOrigin}/collections/sitemap.xml\n`,
          { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
        );
      }
      const path = url.pathname.replace(/\/+$/, '');
      if (
        path === '/terms-and-conditions' ||
        path === '/login/terms-and-conditions'
      ) {
        return Response.redirect(`${marketingOrigin}/terms`, 301);
      }
      if (path === '/privacy-policy') {
        return Response.redirect(`${marketingOrigin}/privacy`, 301);
      }
      if (isMarketingPath(path)) {
        return Response.redirect(marketingOrigin + path, 301);
      }
    }

    // Redirect app subdomain root based on session cookie presence.
    // Lightweight check avoids betterAuth instantiation + D1 query (~3-5ms CPU).
    // If cookie is expired/invalid, user hits /dashboard → middleware redirects to /login.
    if (url.pathname === '/' && isAppHost) {
      const cookieHeader = request.headers.get('Cookie') || '';
      const hasSession = cookieHeader.includes('better-auth.session_token=');
      if (hasSession) {
        return withNoIndex(Response.redirect(`${url.origin}/dashboard`, 302));
      }
      const landingUrl = url.hostname.replace('app.', '');
      return withNoIndex(Response.redirect(`https://${landingUrl}/`, 302));
    }

    // Handle presence WebSocket requests before React Router
    const presenceResponse = await handlePresenceWebSocket(request, env);
    if (presenceResponse) {
      if (presenceResponse.status === 101) return presenceResponse;
      return withNoIndex(presenceResponse);
    }

    const context = new RouterContextProvider();
    context.set(cloudflareContext, { env, ctx });
    if (timing) {
      context.set(dashboardTimingContext, timing);
      timing.mark('handlerMs');
    }
    let response: Response | undefined;
    try {
      response = await requestHandler(request, context);
    } finally {
      timing?.finish(response?.status ?? 500);
    }

    if (
      isPublicSharing(url.pathname) ||
      /^\/sharing(?:\/|\.data$|$)/.test(url.pathname)
    ) {
      return sharingResponse(url.pathname, response, request.method);
    }

    // Add edge caching ONLY for the landing page
    // All other routes are SSR with authenticated content - don't cache
    const isLandingPage = url.pathname === '/';
    const isHtmlResponse = response.headers
      .get('content-type')
      ?.includes('text/html');

    if (isLandingPage && isHtmlResponse) {
      const headers = new Headers(response.headers);
      // Landing page: cache at edge for 1 hour, browser always revalidates
      headers.set(
        'Cache-Control',
        'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
      );
      if (isAppHost) {
        headers.set('X-Robots-Tag', 'noindex, nofollow');
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return withNoIndex(response);
  },
} satisfies ExportedHandler<Env>;
