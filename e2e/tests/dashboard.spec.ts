import { RouterContextProvider } from 'react-router';
import { cloudflareContext, orgContext } from '../../app/context';
import { loader } from '../../app/routes/dashboard';
import { withAuthoringDatabase } from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';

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
