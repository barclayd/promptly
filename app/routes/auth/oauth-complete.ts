import { redirect } from 'react-router';
import { cloudflareContext } from '~/context';
import { getAuth } from '~/lib/auth.server';
import {
  inviteIdFromTarget,
  pendingInvitations,
} from '~/lib/invitations.server';
import { getRedirectTarget } from '~/lib/redirect';
import type { Route } from './+types/oauth-complete';

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const auth = getAuth(context);
  const url = new URL(request.url);
  const target = getRedirectTarget(url.searchParams.get('redirectTo'));

  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return redirect(`/login?redirectTo=${encodeURIComponent(target)}`);
  }

  const db = context.get(cloudflareContext).env.promptly;
  const [org] = await auth.api.listOrganizations({ headers: request.headers });
  if (org) {
    // Signing in again must not silently join any other workspaces.
    await auth.api.setActiveOrganization({
      body: { organizationId: org.id },
      headers: request.headers,
    });

    // A trial created before an invitation belongs to the user's own workspace.
    await db
      .prepare(
        `UPDATE subscription SET organization_id = ?
         WHERE user_id = ? AND organization_id IS NULL
         AND EXISTS (SELECT 1 FROM member WHERE organization_id = ?
           AND user_id = subscription.user_id AND role = 'owner')`,
      )
      .bind(org.id, session.user.id, org.id)
      .run();
    return redirect(target);
  }

  // An explicit invite always wins, even if another team invited this user.
  const inviteId = inviteIdFromTarget(target);
  const pending =
    !inviteId && session.user.emailVerified
      ? await pendingInvitations(db, session.user.email)
      : [];
  const invitationId =
    inviteId ?? (pending.length === 1 ? pending[0].id : null);
  if (!invitationId) return redirect(target);

  const accepted = await auth.api.acceptInvitation({
    body: { invitationId },
    headers: request.headers,
    asResponse: true,
  });
  if (!accepted.ok) return redirect(`/invite/${invitationId}`);
  return redirect(inviteId ? '/dashboard' : target);
};

const OAuthComplete = () => null;
export default OAuthComplete;
