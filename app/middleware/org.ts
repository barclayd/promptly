import { type MiddlewareFunction, redirect } from 'react-router';
import {
  authContext,
  cloudflareContext,
  orgContext,
  sessionContext,
} from '~/context';
import { isMarketingPath } from '~/lib/marketing';
import { getActiveOrganization } from '~/lib/org.server';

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
  if (isPublicRoute(url.pathname)) {
    return;
  }

  const session = context.get(sessionContext);
  if (!session?.user) return;

  // The session selects a preferred workspace. Current membership determines access.
  const activeId = session.session.activeOrganizationId ?? null;
  const org = await getActiveOrganization(
    context.get(cloudflareContext).env.promptly,
    session.user.id,
    activeId,
  );

  if (activeId && org?.organizationId !== activeId) {
    // Preserve Better Auth's cleanup when the active membership was revoked.
    await context.get(authContext).api.setActiveOrganization({
      body: { organizationId: null },
      headers: request.headers,
      asResponse: true,
    });
  }

  if (!org) throw redirect('/onboarding/setup-workspace');
  context.set(orgContext, org);
};
