import {
  authContext,
  cloudflareContext,
  orgContext,
  userContext,
} from '../../app/context';
import { toRequestCookieHeader } from '../../app/lib/auth-cookies.server';
import { getMcpWorkspace } from '../../app/lib/mcp/connections.server';
import { loader as settings } from '../../app/routes/settings';
import { applyAuthoringFixtureMigration } from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';
import {
  socialAuthEmail,
  socialAuthOrigin,
  socialAuthPassword,
  withSocialAuth,
} from '../fixtures/social-auth';

test('Settings respects workspace permissions without blocking MCP for non-owners', async () => {
  await withSocialAuth(async ({ auth, context, db }) => {
    for (const migration of [
      '0008_add_api_key_table.sql',
      '0015_add_llm_api_key_table.sql',
      '0021_add_apikey_reference_and_config.sql',
      '0022_make_apikey_user_id_nullable.sql',
      '0024_mcp_connections.sql',
      '0031_mcp_external_servers.sql',
    ]) {
      await applyAuthoringFixtureMigration(db, migration);
    }
    await db.batch([
      db.prepare(`UPDATE user SET created_at = datetime('now'), updated_at = datetime('now')
        WHERE id = 'existing-user'`),
      db.prepare(`INSERT INTO organization (id, name, slug, created_at) VALUES
        ('team', 'Team', 'team', 1), ('personal', 'Personal', 'personal', 1)`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        VALUES ('invitee', 'team', 'existing-user', 'owner', 1)`),
      db.prepare(`INSERT INTO apikey (id, key, reference_id, created_at, updated_at)
        VALUES ('promptly-key', 'test', 'team', 1, 1)`),
      db.prepare(`INSERT INTO llm_api_key (id, organization_id, name, provider,
        encrypted_key, key_hint, created_by, created_at, updated_at)
        VALUES ('model-key', 'team', 'Model', 'openai', 'test', 'hint', 'existing-user', 1, 1)`),
    ]);
    const signIn = await auth.api.signInEmail({
      body: { email: socialAuthEmail, password: socialAuthPassword },
      asResponse: true,
    });
    const headers = { Cookie: toRequestCookieHeader(signIn) };
    const session = await auth.api.getSession({ headers });
    if (!session) throw new Error('Missing session');
    context.get(cloudflareContext).env.MCP_ENABLED = 'true';
    context.set(authContext, auth);
    context.set(userContext, session.user);
    context.set(orgContext, {
      organizationId: 'team',
      organizationName: 'Team',
      organizationSlug: 'team',
      memberRole: 'owner',
    });
    const url = new URL('/settings?tab=mcp', socialAuthOrigin);
    const load = () =>
      settings({
        context,
        params: {},
        pattern: '/settings',
        url,
        request: new Request(url, { headers }),
      });

    expect((await load()).apiKeys).toMatchObject([{ id: 'promptly-key' }]);
    await db
      .prepare("UPDATE member SET role = 'admin' WHERE id = 'invitee'")
      .run();
    expect(await load()).toMatchObject({
      apiKeys: [],
      llmApiKeys: [{ id: 'model-key' }],
      mcp: { enabled: true, canManageWorkspaceConnections: true },
    });
    await db
      .prepare("UPDATE member SET role = 'member' WHERE id = 'invitee'")
      .run();
    expect(await load()).toMatchObject({
      apiKeys: [],
      llmApiKeys: [],
      mcp: { enabled: true, canManageWorkspaceConnections: false },
    });
    await db
      .prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
      VALUES ('extra', 'personal', 'existing-user', 'owner', 2)`)
      .run();
    expect((await load()).mcp).toBeNull();
    await expect(getMcpWorkspace(db, session.user.id)).rejects.toMatchObject({
      code: 'workspace_unavailable',
    });
  });
});
