import { IconTrendingUp, IconUserPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { InviteMemberDialog } from '~/components/invite-member-dialog';
import { PendingInvitationsTable } from '~/components/pending-invitations-table';
import { TeamEmptyState } from '~/components/team-empty-state';
import { TeamMembersTable } from '~/components/team-members-table';
import { Button } from '~/components/ui/button';
import { UpgradeGateModal } from '~/components/upgrade-gate-modal';
import { cloudflareContext, orgContext, userContext } from '~/context';
import { useCanManageBilling } from '~/hooks/use-can-manage-billing';
import { useSubscription } from '~/hooks/use-subscription';
import type { Route } from './+types/team';

type MemberRow = {
  id: string;
  userId: string;
  role: 'member' | 'admin' | 'owner';
  createdAt: number | string;
  name: string;
  email: string;
  image: string | null;
};

type InvitationRow = {
  id: string;
  email: string;
  role: string | null;
  status: string;
  expiresAt: number | string;
  createdAt: number | string;
  inviterId: string;
};

// biome-ignore lint/correctness/noEmptyPattern: react router default
export const meta = ({}: Route.MetaArgs) => [
  { title: 'Team | Promptly' },
  {
    name: 'description',
    content: 'Manage your team members and invitations',
  },
];

export const loader = async ({ context }: Route.LoaderArgs) => {
  const org = context.get(orgContext);
  const currentUser = context.get(userContext);
  if (!org || !currentUser) {
    throw new Response('Unauthorized', { status: 403 });
  }

  const db = context.get(cloudflareContext).env.promptly;
  // Check membership in the same snapshot as the roster and invitations.
  // Joining users avoids binding one parameter per member on large teams.
  const hasAccess = `EXISTS (
    SELECT 1 FROM member WHERE organization_id = ?1 AND user_id = ?2
  )`;
  const [roster, invitations] = await db.batch([
    db
      .prepare(
        `SELECT m.id, m.user_id AS userId, m.role, m.created_at AS createdAt,
                u.name, u.email, u.image
         FROM member m JOIN user u ON u.id = m.user_id
         WHERE m.organization_id = ?1 AND ${hasAccess}`,
      )
      .bind(org.organizationId, currentUser.id),
    db
      .prepare(
        `SELECT id, email, role, status, expires_at AS expiresAt,
                created_at AS createdAt, inviter_id AS inviterId
         FROM invitation WHERE organization_id = ?1 AND status = 'pending' AND ${hasAccess}`,
      )
      .bind(org.organizationId, currentUser.id),
  ]);

  if (!roster.results.length) {
    throw new Response('Unauthorized', { status: 403 });
  }

  const members = (roster.results as MemberRow[]).map((row) => ({
    id: row.id,
    userId: row.userId,
    organizationId: org.organizationId,
    role: row.role,
    createdAt: new Date(row.createdAt),
    user: {
      id: row.userId,
      name: row.name,
      email: row.email,
      image: row.image,
    },
  }));
  const pendingInvitations = (invitations.results as InvitationRow[]).map(
    (row) => ({
      ...row,
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    }),
  );

  return {
    members,
    currentUserId: currentUser.id,
    currentUserName: currentUser.name,
    currentUserImage: currentUser.image,
    pendingInvitations,
  };
};

const Team = ({ loaderData }: Route.ComponentProps) => {
  const {
    members,
    currentUserImage,
    currentUserName,
    currentUserId,
    pendingInvitations,
  } = loaderData;

  const { subscription } = useSubscription();
  const { canManageBilling } = useCanManageBilling();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const hasOtherMembers = members.some(
    (member) => member.userId !== currentUserId,
  );
  const hasPendingInvitations = pendingInvitations.length > 0;

  // Show empty state only if no other members AND no pending invitations
  const showEmptyState = !hasOtherMembers && !hasPendingInvitations;

  // Show upgrade button for admin/owner when not on active Pro
  const showUpgradeButton =
    canManageBilling &&
    (!subscription ||
      subscription.status === 'expired' ||
      subscription.status === 'canceled' ||
      subscription.status === 'trialing');

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2 bg-muted/40 dark:bg-background">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">Team</h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Manage your team members and invitations
                </p>
              </div>
              {!showEmptyState && (
                <div className="flex items-center gap-2">
                  {showUpgradeButton && (
                    <Button
                      variant="outline"
                      onClick={() => setShowUpgradeModal(true)}
                      className="gap-2 text-indigo-600 border-indigo-200 hover:bg-indigo-50 dark:text-indigo-400 dark:border-indigo-500/30 dark:hover:bg-indigo-500/10"
                    >
                      <IconTrendingUp className="size-4" />
                      Upgrade
                    </Button>
                  )}
                  <InviteMemberDialog>
                    <Button className="gap-2 shadow-sm">
                      <IconUserPlus className="size-4" />
                      Invite Members
                    </Button>
                  </InviteMemberDialog>
                </div>
              )}
            </div>

            {showEmptyState ? (
              <div className="flex min-h-[60vh] items-center justify-center">
                <TeamEmptyState
                  currentUserImage={currentUserImage}
                  currentUserName={currentUserName}
                />
              </div>
            ) : (
              <div className="space-y-8">
                {/* Members Table */}
                <div className="space-y-3">
                  <div className="text-sm font-medium text-foreground">
                    Team Members
                  </div>
                  <TeamMembersTable
                    members={members}
                    currentUserId={currentUserId}
                  />
                </div>

                {/* Pending Invitations */}
                {hasPendingInvitations && (
                  <PendingInvitationsTable invitations={pendingInvitations} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <UpgradeGateModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        resource="team"
      />
    </div>
  );
};

export default Team;
