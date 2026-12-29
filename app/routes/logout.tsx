import { data, redirect } from 'react-router';
import { toast } from 'sonner';
import { cloudflareContext } from '~/context';
import { getAuth } from '~/lib/auth.server';
import { forwardAuthCookies } from '~/lib/auth-cookies.server';
import { signOut } from '~/lib/logout.server';
import type { Route } from './+types/logout';

const performLogout = async (
  request: Request,
  context: Route.LoaderArgs['context'],
) => {
  const auth = getAuth(context);

  const response = await signOut(
    context.get(cloudflareContext).env.AUTH_CACHE,
    () =>
      auth.api.signOut({
        headers: request.headers,
        asResponse: true,
      }),
  );
  if (!response.ok) throw response;

  const headers = forwardAuthCookies(response);

  headers.append(
    'Set-Cookie',
    'better-auth.state=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  );

  return redirect('/login', { headers });
};

export const loader = async ({ request, context }: Route.LoaderArgs) =>
  performLogout(request, context);

export const action = async ({ request, context }: Route.ActionArgs) =>
  performLogout(request, context);

// A failed account-menu submission must leave the current work in place.
export const clientAction = async ({
  request,
  serverAction,
}: Route.ClientActionArgs) => {
  try {
    return await serverAction();
  } catch (error) {
    if (
      request.signal.aborted ||
      (error instanceof Response && error.status < 400)
    )
      throw error;
    toast.error('Could not confirm logout. Try again from the account menu.');
    return data(null, { status: 503 });
  }
};
