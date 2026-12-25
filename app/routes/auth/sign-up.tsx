import { nanoid } from 'nanoid';
import { data, redirect, useFetcher, useSearchParams } from 'react-router';
import { z } from 'zod';
import { SignUpForm } from '~/components/sign-up-form';
import { cloudflareContext } from '~/context';
import { recordWorkspaceEntry } from '~/lib/acquisition.server';
import { getAuth } from '~/lib/auth.server';
import {
  forwardAuthCookies,
  toRequestCookieHeader,
} from '~/lib/auth-cookies.server';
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
export const loader = ({ url }: Route.LoaderArgs) => {
  const id = inviteIdFromTarget(
    getRedirectTarget(url.searchParams.get('redirectTo')),
  );
  return id ? redirect(`/invite/${id}`) : null;
};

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
      body: {
        name: result.data.name,
        email: result.data.email,
        password: result.data.password,
      },
      asResponse: true,
    });

    const cookieHeader = toRequestCookieHeader(response);

    if (cookieHeader) {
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
    }

    return redirect(target, {
      headers: forwardAuthCookies(response),
    });
  } catch (error) {
    console.error('Sign up error:', error);

    const message =
      error instanceof Error ? error.message : 'Registration failed';
    return data({ errors: { email: [message] } }, { status: 400 });
  }
};

export default function SignUp() {
  const fetcher = useFetcher();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');

  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignUpForm fetcher={fetcher} redirectTo={redirectTo} />
      </div>
    </div>
  );
}
