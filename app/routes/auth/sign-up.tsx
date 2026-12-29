import { nanoid } from 'nanoid';
import { data, redirect, useFetcher, useSearchParams } from 'react-router';
import { z } from 'zod';
import { SignUpForm } from '~/components/sign-up-form';
import { cloudflareContext, sessionContext } from '~/context';
import { recordWorkspaceEntry } from '~/lib/acquisition.server';
import { getAuth } from '~/lib/auth.server';
import {
  forwardAuthCookies,
  toRequestCookieHeader,
} from '~/lib/auth-cookies.server';
import {
  authFormError,
  submitAuthForm,
  useAuthReturnPath,
} from '~/lib/auth-form';
import {
  inviteIdFromTarget,
  pendingInvitations,
} from '~/lib/invitations.server';
import { getRedirectTarget } from '~/lib/redirect';
import { signUpSchema } from '~/lib/validations/auth';
import type { Route } from './+types/sign-up';

// biome-ignore lint/correctness/noEmptyPattern: react router default
export const meta = ({}: Route.MetaArgs) => [
  { title: 'Promptly' },
  {
    name: 'description',
    content: 'Signup | The prompt CMS for teams building with AI',
  },
];

// The sign-in page can link back to sign-up with the invitation as its return URL.
export const loader = ({ url, context }: Route.LoaderArgs) => {
  const target = getRedirectTarget(url.searchParams.get('redirectTo'));
  if (context.get(sessionContext)?.user) return redirect(target);
  const id = inviteIdFromTarget(target);
  return id ? redirect(`/invite/${id}`) : null;
};

export const clientAction = submitAuthForm;

export const action = async ({ request, context }: Route.ActionArgs) => {
  const formData = await request.formData();
  const redirectTo = formData.get('redirectTo');
  const target = getRedirectTarget(redirectTo);
  const inviteId = inviteIdFromTarget(target);
  if (inviteId) return redirect(`/invite/${inviteId}`);

  const rawData = {
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  };

  const result = signUpSchema.safeParse(rawData);

  if (!result.success) {
    return data(
      { errors: z.flattenError(result.error).fieldErrors },
      { status: 400 },
    );
  }

  const auth = getAuth(context);

  try {
    const response = await auth.api.signUpEmail({
      headers: request.headers,
      body: {
        name: result.data.name,
        email: result.data.email,
        password: result.data.password,
      },
      asResponse: true,
    });

    if (response.status === 429)
      return authFormError(
        'Too many attempts. Please wait and try again.',
        429,
      );
    if (!response.ok && response.status < 500)
      return authFormError(
        'We couldn’t create this account. Try signing in or resetting your password.',
        400,
      );
    const cookieHeader = toRequestCookieHeader(response);
    if (!response.ok || !cookieHeader)
      return authFormError(
        'Account creation is unavailable. Please try again.',
      );

    const db = context.get(cloudflareContext).env.promptly;
    // A password sign-up alone does not prove ownership of the invited email.
    // Leave the invitation for the emailed link instead of joining every team.
    const invites = await pendingInvitations(db, result.data.email);
    if (!invites.length) {
      const org = await auth.api.createOrganization({
        body: {
          name: `${result.data.name}'s Workspace`,
          slug: nanoid(10),
        },
        headers: { Cookie: cookieHeader },
      });

      // Backfill organization_id on the subscription created by the signup hook
      if (org?.id) {
        const session = await auth.api.getSession({
          headers: { Cookie: cookieHeader },
        });
        if (session?.user?.id) {
          await db
            .prepare(
              'UPDATE subscription SET organization_id = ? WHERE user_id = ? AND organization_id IS NULL',
            )
            .bind(org.id, session.user.id)
            .run();
          await recordWorkspaceEntry(request, db, session.user.id, org.id);
        }
      }
    }
    return redirect(target, {
      headers: forwardAuthCookies(response),
    });
  } catch {
    return authFormError('Account creation is unavailable. Please try again.');
  }
};

export default function SignUp() {
  const fetcher = useFetcher();
  const [searchParams] = useSearchParams();
  const redirectTo = useAuthReturnPath(searchParams.get('redirectTo'));

  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignUpForm fetcher={fetcher} redirectTo={redirectTo} />
      </div>
    </div>
  );
}
