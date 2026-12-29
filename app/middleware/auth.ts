import { type MiddlewareFunction, redirect } from 'react-router';
import { authContext, sessionContext, userContext } from '~/context';
import { getAuth } from '~/lib/auth.server';
import { dashboardTimingContext } from '~/lib/dashboard-timing.server';
import { isMarketingPath } from '~/lib/marketing';
import { getRedirectTarget } from '~/lib/redirect';
import { isPublicSharing } from '~/lib/sharing-paths';

const publicRoutes = [
  '/login',
  '/sign-up',
  '/logout',
  '/api/auth',
  '/api/prompts/get',
  '/auth/social',
  '/invite',
  '/team/accept-invitation',
];

const isPublicRoute = (pathname: string) =>
  isMarketingPath(pathname) ||
  publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

export const authMiddleware: MiddlewareFunction<Response> = async ({
  request,
  url,
  context,
}) => {
  if (url.pathname.startsWith('/api/mcp/external/')) return;
  if (isPublicSharing(url.pathname)) {
    context.set(sessionContext, null);
    return;
  }
  // Create auth instance ONCE and cache in context
  const timing = context.get(dashboardTimingContext);
  timing?.mark('authMs');
  const auth = getAuth(context);
  context.set(authContext, auth);

  // Fetch session ONCE and cache in context
  timing?.mark('sessionMs');
  const session = await auth.api.getSession({ headers: request.headers });
  timing?.mark('sessionEndMs');
  context.set(sessionContext, session);

  if (isPublicRoute(url.pathname)) {
    return;
  }

  if (!session?.user) {
    // A fetcher may be the first to notice an expired session. Return to
    // its page, never the mutation URL, and never replay a POST.
    const referer = request.headers.get('Referer');
    const page =
      url.pathname.startsWith('/api/') && referer ? URL.parse(referer) : url;
    const redirectTo = getRedirectTarget(
      page?.origin === url.origin ? page.pathname + page.search : null,
    );
    throw redirect(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  context.set(userContext, session.user);
};
