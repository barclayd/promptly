import { toRequestCookieHeader } from '../../app/lib/auth-cookies.server';
import { action as login } from '../../app/routes/auth/login';
import { applyAuthoringFixtureMigration } from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  socialAuthPassword,
  withSocialAuth,
} from '../fixtures/social-auth';

// Use the application's timestamp format so Better Auth accepts the cookie cache.
const userDates =
  "UPDATE user SET created_at = datetime('now'), updated_at = datetime('now')";
const credentials = { email: socialAuthEmail, password: socialAuthPassword };

test('password login selects the first membership in the session and cookie', async () => {
  await withSocialAuth(async ({ auth, context, db }) => {
    await db.batch([
      db.prepare(userDates),
      db.prepare(`INSERT INTO organization (id, name, slug, created_at) VALUES
        ('alpha', 'Alpha', 'alpha', 1), ('zulu', 'Zulu', 'zulu', 2)`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES
        ('first', 'zulu', 'existing-user', 'member', 1),
        ('second', 'alpha', 'existing-user', 'owner', 2)`),
    ]);

    const url = new URL('/login', socialAuthOrigin);
    const result = await login({
      context,
      params: {},
      pattern: '/login',
      url,
      request: new Request(url, {
        method: 'POST',
        body: new URLSearchParams({ ...credentials, organizationId: 'alpha' }),
      }),
    });
    if (!(result instanceof Response)) throw new Error('Login failed');
    expect(result.status).toBe(302);
    const headers = { Cookie: toRequestCookieHeader(result) };
    const orgs = await auth.api.listOrganizations({ headers });
    expect(orgs[0].id).toBe('zulu');
    for (const disableCookieCache of [false, true]) {
      const session = await auth.api.getSession({
        headers,
        query: { disableCookieCache },
      });
      expect(session?.session.activeOrganizationId).toBe(orgs[0].id);
    }

    const direct = await auth.handler(
      new Request(new URL('/api/auth/sign-in/email', socialAuthOrigin), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: socialAuthOrigin,
        },
        body: JSON.stringify(credentials),
      }),
    );
    expect(direct.ok).toBe(true);
    const session = await auth.api.getSession({
      headers: { Cookie: toRequestCookieHeader(direct) },
    });
    expect(session?.user.id).toBe('existing-user');
    expect(session?.session.activeOrganizationId).toBeFalsy();
  });
});

test('subscription status requires a current workspace membership', async () => {
  await withSocialAuth(async ({ auth, db }) => {
    await db.prepare(userDates).run();
    const signIn = async () => {
      const response = await auth.api.signInEmail({
        body: credentials,
        asResponse: true,
      });
      expect(response.ok).toBe(true);
      return { Cookie: toRequestCookieHeader(response) };
    };
    // With no membership there is no subscription table to query yet.
    const free = { plan: 'free', hadTrial: false };
    const initial = await signIn();
    expect(
      await auth.api.getSubscriptionStatus({ headers: initial }),
    ).toMatchObject(free);

    await applyAuthoringFixtureMigration(db, '0011_add_subscription_table.sql');
    await applyAuthoringFixtureMigration(
      db,
      '0012_add_organization_id_to_subscription.sql',
    );
    await db.batch([
      db.prepare(
        "INSERT INTO organization (id, name, slug, created_at) VALUES ('team', 'Team', 'team', 1)",
      ),
      db.prepare(
        "INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES ('one', 'team', 'existing-user', 'member', 1)",
      ),
      db.prepare(`INSERT INTO subscription (id, user_id, organization_id, plan, status, created_at, updated_at)
        VALUES ('plan', 'existing-user', 'team', 'pro', 'active', 1, 1)`),
    ]);
    const headers = await signIn();
    const status = () => auth.api.getSubscriptionStatus({ headers });
    expect(await status()).toMatchObject({ plan: 'pro', status: 'active' });

    await db.batch([
      db.prepare("DELETE FROM member WHERE id = 'one'"),
      db.prepare("UPDATE subscription SET status = 'trialing', trial_end = 1"),
    ]);
    expect(await status()).toMatchObject(free);
    expect(
      await db.prepare('SELECT status FROM subscription').first('status'),
    ).toBe('trialing');
  });
});
