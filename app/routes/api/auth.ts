import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { authContext, cloudflareContext } from '~/context';
import { signOut } from '~/lib/logout.server';

export const loader = async ({ request, context }: LoaderFunctionArgs) => {
  const auth = context.get(authContext);
  return auth.handler(request.clone() as unknown as Request);
};

export const action = async ({ request, context }: ActionFunctionArgs) => {
  const auth = context.get(authContext);
  const handle = () => auth.handler(request.clone() as unknown as Request);
  if (
    new URL(request.url).pathname.replace(/\/$/, '') === '/api/auth/sign-out'
  ) {
    return signOut(context.get(cloudflareContext).env.AUTH_CACHE, handle);
  }
  return handle();
};
