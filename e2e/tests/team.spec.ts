import { execFileSync } from 'node:child_process';
import { orgContext, userContext } from '../../app/context';
import { loader } from '../../app/routes/team';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  withSocialAuth,
} from '../fixtures/social-auth';

test('team lists large rosters and pending invitations only for current members', async ({
  page,
}) => {
  await withSocialAuth(async ({ context, db }) => {
    context.set(userContext, {
      id: 'existing-user',
      name: 'Existing user',
      email: socialAuthEmail,
      emailVerified: true,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    context.set(orgContext, {
      organizationId: 'team',
      organizationName: 'Team',
      organizationSlug: 'team',
      memberRole: 'member',
    });
    const url = new URL('/team', socialAuthOrigin);
    const load = () =>
      loader({
        context,
        params: {},
        pattern: '/team',
        url,
        request: new Request(url),
      });

    await db.batch([
      db.prepare(`INSERT INTO organization (id, name, slug, created_at) VALUES
        ('team', 'Team', 'team', 1), ('other', 'Other', 'other', 1)`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        VALUES ('self', 'team', 'existing-user', 'member', 2)`),
    ]);
    expect((await load()).members).toHaveLength(1);

    await db.batch([
      db.prepare(`WITH RECURSIVE ids(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM ids WHERE n < 250)
        INSERT INTO user (id, name, email) SELECT 'staff-'||n, 'Staff', n||'@example.com' FROM ids`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        SELECT id, 'team', id, 'admin', '2025-01-01T00:00:00Z' FROM user WHERE id LIKE 'staff-%'`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        VALUES ('private', 'other', 'existing-user', 'owner', 1)`),
      db.prepare(`INSERT INTO invitation (id, email, organization_id, inviter_id, status, expires_at) VALUES
        ('invite', 'invite@example.com', 'team', 'staff-1', 'pending', 1000),
        ('accepted', 'invited@example.com', 'team', 'staff-1', 'accepted', 1000),
        ('foreign', 'other@example.com', 'other', 'existing-user', 'pending', 1000)`),
    ]);

    const team = await load();
    expect(team.members).toHaveLength(251);
    // Render with Bun to avoid Playwright's JSX transform for component fixtures.
    await page.setContent(
      execFileSync(
        'bun',
        [
          '-e',
          `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { TeamMembersTable } from './app/components/team-members-table';
      console.log(renderToStaticMarkup(createElement(TeamMembersTable, await Bun.stdin.json())));
    `,
        ],
        { input: JSON.stringify(team), encoding: 'utf8' },
      ),
    );
    await expect(page.locator('tbody tr')).toHaveCount(25);
    await expect(page.getByRole('searchbox')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show all' })).toBeVisible();
    expect(team.members.find((m) => m.id === 'staff-250')).toMatchObject({
      role: 'admin',
      createdAt: new Date('2025-01-01T00:00:00Z'),
      user: { id: 'staff-250', email: '250@example.com' },
    });
    expect(team.pendingInvitations).toMatchObject([
      { id: 'invite', expiresAt: new Date(1000) },
    ]);

    // Revocation after middleware selected the team must not expose its roster.
    await db.prepare("DELETE FROM member WHERE id = 'self'").run();
    await expect(load()).rejects.toMatchObject({ status: 403 });
  });
});
