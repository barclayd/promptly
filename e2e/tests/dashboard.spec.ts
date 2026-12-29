import { RouterContextProvider } from 'react-router';
import { cloudflareContext, orgContext } from '../../app/context';
import { getDashboardData } from '../../app/lib/dashboard.server';
import { loader } from '../../app/routes/dashboard';
import {
  applyAuthoringFixtureMigration,
  withAuthoringDatabase,
} from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';

test('dashboard reads use current workspace membership for both loaders', async () => {
  await withAuthoringDatabase(async (db) => {
    for (const name of [
      '0011_add_subscription_table.sql',
      '0012_add_organization_id_to_subscription.sql',
      '0016_add_api_usage_table.sql',
      '0017_add_user_state_table.sql',
    ]) {
      await applyAuthoringFixtureMigration(db, name);
    }
    await db.batch([
      db.prepare(`INSERT INTO user_state (id, user_id, key, value) VALUES
        ('tool', 'alice', 'signup-tool', '/tools/prompt-diff'),
        ('entry', 'alice', 'signup-source', '{}'),
        ('onboarding', 'alice', 'onboarding-completed', '1')`),
      db.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES
        ('primary', 'workspace', 'alice', 'owner', 1),
        ('secondary', 'foreign', 'alice', 'member', 2)`),
      db.prepare(`INSERT INTO composer_version (id, composer_id, content, created_by)
        VALUES ('private-draft', 'foreign-composer', 'Private', 'alice')`),
    ]);

    const first = await getDashboardData(db, 'alice', null);
    expect(first?.org.organizationId).toBe('workspace');
    expect(first?.composer?.content).toBe('<p>Hello</p>');
    expect(first?.root[1].results).toEqual([{ count: 2 }]);
    expect(first?.root[5].results).toEqual([
      { key: 'onboarding-completed', value: '1' },
    ]);

    const second = await getDashboardData(db, 'alice', 'foreign');
    expect(second?.org.memberRole).toBe('member');
    expect(second?.composer?.content).toBe('Private');
    expect(second?.root[1].results).toEqual([{ count: 1 }]);

    await db.prepare("DELETE FROM member WHERE id = 'secondary'").run();
    expect(await getDashboardData(db, 'alice', 'foreign')).toBeNull();
    await db.prepare("DELETE FROM member WHERE id = 'primary'").run();
    expect(await getDashboardData(db, 'alice', null)).toBeNull();
  });
});

test('dashboard previews the latest available composer and prefers its highest published version', async () => {
  await withAuthoringDatabase(async (db) => {
    const context = new RouterContextProvider();
    context.set(cloudflareContext, {
      env: { promptly: db } as Env,
      ctx: {} as ExecutionContext,
    });
    context.set(orgContext, {
      organizationId: 'workspace',
      organizationName: 'Workspace',
      organizationSlug: 'workspace',
      memberRole: 'owner',
    });
    const url = new URL('https://app.promptly.test/dashboard');
    const preview = async () =>
      (
        await loader({
          context,
          params: {},
          pattern: '/dashboard',
          url,
          request: new Request(url),
        })
      ).latestComposer;

    await db.batch([
      db.prepare("UPDATE composer SET updated_at = 10 WHERE id = 'composer'"),
      db.prepare(`INSERT INTO composer (id, name, organization_id, created_by, updated_at, deleted_at) VALUES
        ('empty', 'Empty', 'workspace', 'alice', 40, NULL),
        ('deleted', 'Deleted', 'workspace', 'alice', 30, 30),
        ('older', 'Older', 'workspace', 'alice', 5, NULL)`),
      db.prepare(`INSERT INTO composer_version (id, composer_id, content, created_by) VALUES
        ('deleted-draft', 'deleted', 'Deleted', 'alice'),
        ('private-draft', 'foreign-composer', 'Private', 'alice'),
        ('older-draft', 'older', 'Older', 'alice')`),
    ]);
    expect(await preview()).toEqual({
      name: 'Composer name',
      content: 'Hello',
    });

    await db
      .prepare(`INSERT INTO composer_version (id, composer_id, major, minor, patch, content, created_by, published_at) VALUES
        ('v2', 'composer', 2, 0, 0, 'Highest version', 'alice', 1),
        ('v1', 'composer', 1, 0, 0, 'Later publication', 'alice', 2)`)
      .run();
    expect(await preview()).toEqual({
      name: 'Composer name',
      content: 'Highest version',
    });

    const update = db.prepare(
      "UPDATE composer_version SET content = ? WHERE id = 'v2'",
    );
    const prefix = 'a'.repeat(249);
    await update
      .bind(
        `<p data-id="${'x'.repeat(500)}">   Hello\n<strong>${prefix}🦊${'z'.repeat(5000)}</strong></p>`,
      )
      .run();
    expect((await preview())?.content).toBe(`Hello ${prefix}🦊`);
    await update.bind('<p>  <br> </p>').run();
    expect((await preview())?.content).toBe('');
    await db
      .prepare(
        "UPDATE composer SET deleted_at = 50 WHERE id IN ('composer', 'older')",
      )
      .run();
    expect(await preview()).toBeNull();
  });
});

test('a direct dashboard visit keeps its styles through client navigation', async ({
  authenticatedPage: page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/dashboard');
  const html = await response?.text();

  // React Router serves a critical CSS link in development and a style
  // element in the production dashboard document.
  expect(html).toContain('data-react-router-critical-css');
  const main = page.getByRole('main');
  await expect(main).toHaveCSS('display', 'flex');
  await page.locator('a[href="/prompts"]').first().click();
  await expect(page).toHaveURL('/prompts');
  await expect(main).toHaveCSS('display', 'flex');
  await page.goBack();
  await expect(page).toHaveURL('/dashboard');
  await expect(main).toHaveCSS('display', 'flex');
  expect(errors).toEqual([]);
});
