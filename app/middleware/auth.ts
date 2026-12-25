import { type MiddlewareFunction, redirect } from 'react-router';
import { authContext, sessionContext, userContext } from '~/context';
import { getAuth } from '~/lib/auth.server';
import { isMarketingPath } from '~/lib/marketing';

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
  // Create auth instance ONCE and cache in context
  const auth = getAuth(context);
  context.set(authContext, auth);

  // Fetch session ONCE and cache in context
  const session = await auth.api.getSession({ headers: request.headers });
  context.set(sessionContext, session);

  if (isPublicRoute(url.pathname)) {
    return;
  }

  if (!session?.user) {
    const redirectTo = url.pathname + url.search;
    throw redirect(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  context.set(userContext, session.user);
};
