import { nanoid } from 'nanoid';
import { Link, redirect } from 'react-router';
import { cloudflareContext } from '~/context';
import { recordWorkspaceEntry } from '~/lib/acquisition.server';
import { getAuth } from '~/lib/auth.server';
import { pendingInvitations } from '~/lib/invitations.server';
import { getRedirectTarget } from '~/lib/redirect';
import type { Route } from './+types/onboarding.setup-workspace';

export const loader = async ({ request, context, url }: Route.LoaderArgs) => {
  const auth = getAuth(context);
  const target = getRedirectTarget(url.searchParams.get('redirectTo'));

  // Check if user is authenticated
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return redirect('/login');
  }

  // Check if user already has an organization
  const orgs = await auth.api.listOrganizations({
    headers: request.headers,
  });

  if (orgs && orgs.length > 0) {
    return redirect(target);
  }

  const [invite] = await pendingInvitations(
    context.get(cloudflareContext).env.promptly,
    session.user.email,
  );
  if (invite) {
    // Do not disclose the invitation link to an unverified email account.
    if (!session.user.emailVerified) return null;
    return redirect(`/invite/${invite.id}`);
  }

  // Create default organization
  const org = await auth.api.createOrganization({
    body: {
      name: `${session.user.name}'s Workspace`,
      slug: nanoid(10),
    },
    headers: request.headers,
  });

  if (org?.id)
    await recordWorkspaceEntry(
      request,
      context.get(cloudflareContext).env.promptly,
      session.user.id,
      org.id,
    );
  return redirect(target);
};

const SetupWorkspace = () => (
  <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-3 p-6">
    <h1 className="text-2xl font-semibold">Check your email</h1>
    <p className="text-muted-foreground">
      Open the link in your Promptly invitation email to join your team.
    </p>
    <Link className="underline" to="/logout">
      Sign out
    </Link>
  </main>
);
export default SetupWorkspace;
