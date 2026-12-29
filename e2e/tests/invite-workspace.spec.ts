import type { RouterContextProvider } from 'react-router';
import { toRequestCookieHeader } from '../../app/lib/auth-cookies.server';
import { loader as completeOAuth } from '../../app/routes/auth/oauth-complete';
import { action as signUp } from '../../app/routes/auth/sign-up';
import {
  action as acceptInvite,
  loader as loadInvite,
} from '../../app/routes/invite.$id';
import { loader as setupWorkspace } from '../../app/routes/onboarding.setup-workspace';
import { applyAuthoringFixtureMigration } from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  socialAuthPassword,
  withSocialAuth,
} from '../fixtures/social-auth';

const seedInvites = async (db: D1Database, teams = ['team']) => {
  await applyAuthoringFixtureMigration(db, '0017_add_user_state_table.sql');
  await applyAuthoringFixtureMigration(db, '0011_add_subscription_table.sql');
  await applyAuthoringFixtureMigration(
    db,
    '0012_add_organization_id_to_subscription.sql',
  );
  // The fixture's original user invites a new account at the provider email.
  await db
    .prepare(
      "UPDATE user SET email = 'owner@example.com' WHERE id = 'existing-user'",
    )
    .run();
  for (const team of teams) {
    await db.batch([
      db
        .prepare(
          'INSERT INTO organization (id, name, slug, created_at) VALUES (?, ?, ?, ?)',
        )
        .bind(team, team, team, Date.now()),
      db
        .prepare(
          "INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES (?, ?, 'existing-user', 'owner', ?)",
        )
        .bind(`${team}-owner`, team, Date.now()),
      db
        .prepare(`INSERT INTO invitation (id, organization_id, email, role, expires_at, inviter_id)
        VALUES (?, ?, ?, 'admin', ?, 'existing-user')`)
        .bind(
          `${team}-invite`,
          team,
          socialAuthEmail,
          new Date(Date.now() + 86_400_000).toISOString(),
        ),
    ]);
  }
};

const toolCookie = (tool = 'prompt-diff') =>
  `promptly_entry=organic:/guides:${Math.floor(Date.now() / 1000) + 3600}:/tools/${tool}`;

const signupTools = async (db: D1Database) =>
  (
    await db
      .prepare(`SELECT s.value FROM user_state s JOIN user u ON u.id = s.user_id
    WHERE s.key = 'signup-tool' AND u.email = ?`)
      .bind(socialAuthEmail)
      .all()
  ).results;

const memberships = async (db: D1Database) =>
  (
    await db
      .prepare(`SELECT m.organization_id, m.role FROM member m
     JOIN user u ON u.id = m.user_id WHERE u.email = ?`)
      .bind(socialAuthEmail)
      .all()
  ).results;

test('email sign-up through an invite only creates the invited membership', async () => {
  await withSocialAuth(async ({ context, db }) => {
    await seedInvites(db);
    const url = new URL('/invite/team-invite', socialAuthOrigin);
    const route = {
      context,
      params: { id: 'team-invite' },
      pattern: '/invite/:id',
      url,
    } as const;
    const { invitation } = await loadInvite({
      ...route,
      request: new Request(url),
    });
    expect(invitation.organizationId).toBe('team');
    const response = await acceptInvite({
      ...route,
      request: new Request(url, {
        method: 'POST',
        headers: { cookie: toolCookie(), Origin: socialAuthOrigin },
        body: new URLSearchParams({
          intent: 'signup',
          name: 'Teammate',
          password: socialAuthPassword,
          confirmPassword: socialAuthPassword,
        }),
      }),
    });
    expect(response).toBeInstanceOf(Response);
    if (!(response instanceof Response))
      throw new Error('Invite sign-up failed');
    expect(await signupTools(db)).toEqual([{ value: '/tools/prompt-diff' }]);
    expect(await memberships(db)).toEqual([
      { organization_id: 'team', role: 'admin' },
    ]);
    expect(response.headers.get('Location')).toBe('/dashboard');
  });
});

test('a verified social sign-up follows only the invite in the link', async () => {
  await withSocialAuth(async ({ context, db, callback }) => {
    await seedInvites(db, ['other', 'team']);
    const signIn = await callback(
      'google',
      '/invite/team-invite',
      true,
      toolCookie(),
    );
    expect(await signupTools(db)).toEqual([{ value: '/tools/prompt-diff' }]);
    const url = new URL(signIn.headers.get('Location') ?? '', socialAuthOrigin);
    const response = await completeOAuth({
      context,
      params: {},
      pattern: '/auth/oauth-complete',
      url,
      request: new Request(url, {
        headers: { Cookie: toRequestCookieHeader(signIn) },
      }),
    });
    expect(await memberships(db)).toEqual([
      { organization_id: 'team', role: 'admin' },
    ]);
    expect(response.headers.get('Location')).toBe('/dashboard');
    // The next login must not auto-accept the remaining invite or move a personal trial.
    await db
      .prepare(`INSERT INTO subscription (id, user_id, plan, status, created_at, updated_at)
        SELECT 'trial', id, 'pro', 'trialing', 1, 1 FROM user WHERE email = ?`)
      .bind(socialAuthEmail)
      .run();
    const next = await callback(
      'google',
      '/dashboard',
      true,
      toolCookie('prompt-to-typescript'),
    );
    expect(await signupTools(db)).toEqual([{ value: '/tools/prompt-diff' }]);
    const nextUrl = new URL(
      next.headers.get('Location') ?? '',
      socialAuthOrigin,
    );
    await completeOAuth({
      context,
      params: {},
      pattern: '/auth/oauth-complete',
      url: nextUrl,
      request: new Request(nextUrl, {
        headers: { Cookie: toRequestCookieHeader(next) },
      }),
    });
    expect(
      await db
        .prepare("SELECT organization_id FROM subscription WHERE id = 'trial'")
        .first(),
    ).toEqual({ organization_id: null });
    expect(
      await db
        .prepare("SELECT status FROM invitation WHERE id = 'other-invite'")
        .first('status'),
    ).toBe('pending');
  });
});

const onboard = (context: RouterContextProvider, signIn: Response) => {
  const url = new URL('/onboarding/setup-workspace', socialAuthOrigin);
  return setupWorkspace({
    context,
    params: {},
    pattern: '/onboarding/setup-workspace',
    url,
    request: new Request(url, {
      headers: { Cookie: toRequestCookieHeader(signIn) },
    }),
  });
};

test('password sign-up outside the invitation waits for the emailed link', async () => {
  await withSocialAuth(async ({ context, db }) => {
    await seedInvites(db);
    await db
      .prepare('UPDATE invitation SET expires_at = ?')
      .bind(Date.now() + 60_000)
      .run();
    const url = new URL('/sign-up', socialAuthOrigin);
    const response = await signUp({
      context,
      params: {},
      pattern: '/sign-up',
      url,
      request: new Request(url, {
        method: 'POST',
        headers: { cookie: toolCookie(), Origin: socialAuthOrigin },
        body: new URLSearchParams({
          name: 'Teammate',
          email: socialAuthEmail,
          password: socialAuthPassword,
          confirmPassword: socialAuthPassword,
        }),
      }),
    });
    if (!(response instanceof Response)) throw new Error('Sign-up failed');
    expect(await signupTools(db)).toEqual([{ value: '/tools/prompt-diff' }]);
    expect(await onboard(context, response)).toBeNull();
    expect(await memberships(db)).toEqual([]);
    expect(
      await db.prepare('SELECT status FROM invitation').first('status'),
    ).toBe('pending');
  });
});

test('onboarding directs verified users to their pending invite before creating a personal workspace', async () => {
  await withSocialAuth(async ({ context, db, callback }) => {
    await seedInvites(db);
    const signIn = await callback('google', '/dashboard');
    const response = await onboard(context, signIn);
    expect(await memberships(db)).toEqual([]);
    expect(response?.headers.get('Location')).toBe('/invite/team-invite');
  });
});

test('onboarding keeps the invite link private until the email is verified', async () => {
  await withSocialAuth(async ({ context, db, callback }) => {
    await seedInvites(db);
    const signIn = await callback('google', '/dashboard', false);
    expect(await onboard(context, signIn)).toBeNull();
    expect(await memberships(db)).toEqual([]);
  });
});

test('an expired invitation does not block personal workspace creation', async () => {
  await withSocialAuth(async ({ context, db, callback }) => {
    await seedInvites(db);
    const signIn = await callback('google', '/dashboard');
    await db
      .prepare('UPDATE invitation SET expires_at = ?')
      .bind(new Date(Date.now() - 60_000).toISOString())
      .run();
    const response = await onboard(context, signIn);
    expect(response?.headers.get('Location')).toBe('/dashboard');
    expect(await memberships(db)).toEqual([
      { organization_id: expect.not.stringMatching(/^team$/), role: 'owner' },
    ]);
  });
});
