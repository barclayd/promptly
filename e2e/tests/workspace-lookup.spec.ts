import { RouterContextProvider } from 'react-router';
import { cloudflareContext, orgContext } from '../../app/context';
import { toRequestCookieHeader } from '../../app/lib/auth-cookies.server';
import { authMiddleware } from '../../app/middleware/auth';
import { orgMiddleware } from '../../app/middleware/org';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  socialAuthPassword,
  withSocialAuth,
} from '../fixtures/social-auth';

test('workspace selection checks current membership even on a large team', async () => {
  await withSocialAuth(async ({ auth, context, db }) => {
    await db.batch([
      db.prepare(`UPDATE user SET created_at = datetime('now'), updated_at = datetime('now')
        WHERE id = 'existing-user'`),
      db.prepare(`INSERT INTO organization (id, name, slug, created_at) VALUES
        ('personal', 'Personal', 'personal', 1), ('team', 'Team', 'team', 2)`),
      db.prepare(`WITH RECURSIVE ids(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM ids WHERE n < 250)
        INSERT INTO user (id, name, email) SELECT 'staff-'||n, 'Staff', n||'@example.com' FROM ids`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        SELECT id, 'team', id, 'member', 1 FROM user WHERE id LIKE 'staff-%'`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES
        ('one', 'personal', 'existing-user', 'owner', 1),
        ('two', 'team', 'existing-user', 'member', 2)`),
    ]);

    const signIn = await auth.api.signInEmail({
      body: { email: socialAuthEmail, password: socialAuthPassword },
      asResponse: true,
    });
    const headers = { Cookie: toRequestCookieHeader(signIn) };
    const load = async () => {
      const requestContext = new RouterContextProvider();
      requestContext.set(cloudflareContext, context.get(cloudflareContext));
      const url = new URL('/dashboard', socialAuthOrigin);
      const args = {
        context: requestContext,
        params: {},
        pattern: url.pathname,
        url,
        request: new Request(url, { headers }),
      };
      const next = async () => new Response();
      await authMiddleware(args, next);
      await orgMiddleware(args, next);
      return requestContext.get(orgContext);
    };
    const personal = { organizationId: 'personal', memberRole: 'owner' };
    await expect(load()).resolves.toMatchObject(personal);
    const switchTeam = await auth.api.setActiveOrganization({
      headers,
      body: { organizationId: 'team' },
      asResponse: true,
    });
    expect(switchTeam.ok).toBe(true);
    headers.Cookie = toRequestCookieHeader(switchTeam);
    await expect(load()).resolves.toEqual({
      organizationId: 'team',
      organizationName: 'Team',
      organizationSlug: 'team',
      memberRole: 'member',
    });

    await db.prepare("UPDATE member SET role = 'admin' WHERE id = 'two'").run();
    await expect(load()).resolves.toMatchObject({ memberRole: 'admin' });
    await db.prepare("DELETE FROM member WHERE id = 'two'").run();
    await expect(load()).resolves.toMatchObject(personal);
    const session = await auth.api.getSession({
      headers,
      query: { disableCookieCache: true },
    });
    expect(session?.session.activeOrganizationId).toBeNull();

    await db.prepare("DELETE FROM member WHERE id = 'one'").run();
    const redirect = await load().catch((response: Response) => response);
    expect(redirect).toBeInstanceOf(Response);
    if (redirect instanceof Response) {
      expect(redirect.status).toBe(302);
      expect(redirect.headers.get('location')).toBe(
        '/onboarding/setup-workspace',
      );
    }
  });
});
