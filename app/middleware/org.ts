import { type MiddlewareFunction, redirect } from 'react-router';
import {
  authContext,
  cloudflareContext,
  orgContext,
  sessionContext,
} from '~/context';
import { dashboardContext, getDashboardData } from '~/lib/dashboard.server';
import { dashboardTimingContext } from '~/lib/dashboard-timing.server';
import { isMarketingPath } from '~/lib/marketing';
import { getActiveOrganization } from '~/lib/org.server';
import { getRedirectTarget } from '~/lib/redirect';
import { isPublicSharing } from '~/lib/sharing-paths';

const publicRoutes = [
  '/login',
  '/sign-up',
  '/logout',
  '/api/auth',
  '/api/prompts/get',
  '/auth/social',
  '/auth/oauth-complete',
  '/onboarding',
  '/invite',
];

const isPublicRoute = (pathname: string) =>
  isMarketingPath(pathname) ||
  publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

export const orgMiddleware: MiddlewareFunction<Response> = async ({
  request,
  url,
  context,
}) => {
  if (url.pathname.startsWith('/api/mcp/external/')) return;
  if (isPublicSharing(url.pathname)) {
    return;
  }
  if (isPublicRoute(url.pathname)) {
    return;
  }

  const session = context.get(sessionContext);
  if (!session?.user) return;

  // The session selects a preferred workspace. Current membership determines access.
  const activeId = session.session.activeOrganizationId ?? null;
  const db = context.get(cloudflareContext).env.promptly;
  const timing = context.get(dashboardTimingContext);
  if (
    request.method === 'GET' &&
    new URL(request.url).pathname === '/dashboard'
  ) {
    // On a revoked preference or a failed batch, use the ordinary path below.
    // It handles workspace fallback and keeps root read errors non-fatal.
    timing?.mark('batchMs');
    const dashboard = await getDashboardData(
      db,
      session.user.id,
      activeId,
      timing?.recordBatch,
    ).catch(() => null);
    timing?.endBatch(!dashboard);
    if (dashboard) {
      context.set(orgContext, dashboard.org);
      context.set(dashboardContext, dashboard);
      timing?.mark('orgEndMs');
      return;
    }
  }

  const org = await getActiveOrganization(db, session.user.id, activeId);

  if (activeId && org?.organizationId !== activeId) {
    // Preserve Better Auth's cleanup when the active membership was revoked.
    await context.get(authContext).api.setActiveOrganization({
      body: { organizationId: null },
      headers: request.headers,
      asResponse: true,
    });
  }

  timing?.mark('orgEndMs');
  if (!org) {
    const target = getRedirectTarget(url.pathname + url.search);
    const search =
      target === '/dashboard'
        ? ''
        : `?redirectTo=${encodeURIComponent(target)}`;
    throw redirect(`/onboarding/setup-workspace${search}`);
  }
  context.set(orgContext, org);
};
