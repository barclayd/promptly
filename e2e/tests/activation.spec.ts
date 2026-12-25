import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { recordWorkspaceEntry } from '../../app/lib/acquisition.server';
import {
  applyAuthoringFixtureMigration,
  withAuthoringDatabase,
} from '../fixtures/authoring-database';

test('activation counts the first attributed workspace and only publications in its first week', async () => {
  await withAuthoringDatabase(async (db) => {
    await applyAuthoringFixtureMigration(db, '0017_add_user_state_table.sql');
    const record = (cookie: string, workspace = 'workspace') =>
      recordWorkspaceEntry(
        new Request('https://app.promptlycms.com/sign-up', {
          headers: { cookie },
        }),
        db,
        'alice',
        workspace,
      );
    const report = await readFile('scripts/organic-activation.sql', 'utf8');
    const rows = async () => (await db.prepare(report).all()).results;

    await record('');
    await record('promptly_entry=organic:/?q=private');
    expect(await db.prepare('SELECT * FROM user_state').first()).toBeNull();
    await record('promptly_entry=organic:/');
    await record('promptly_entry=direct:/contact', 'foreign');
    expect(
      await db.prepare('SELECT value FROM user_state').first('value'),
    ).toBe(
      JSON.stringify({ source: 'organic', path: '/', workspace: 'workspace' }),
    );
    await db.prepare("UPDATE user SET email = 'alice@fictional.test'").run();
    expect(await rows()).toEqual([]);
    // Age the cohort. Existing historical publications and drafts do not count.
    const start = Date.UTC(2022, 0, 1);
    await db.prepare('UPDATE user_state SET created_at = ?').bind(start).run();
    await db
      .prepare(
        "UPDATE prompt_version SET published_at = ? WHERE id = 'prompt-v1'",
      )
      .bind(start + 7 * 86400000)
      .run();
    expect(await rows()).toMatchObject([
      { workspaces: 1, published_in_week_one: 0 },
    ]);
    await db
      .prepare(
        "UPDATE prompt_version SET published_at = ? WHERE prompt_id = 'prompt' AND published_at IS NOT NULL",
      )
      .bind(start + 1)
      .run();
    expect(await rows()).toEqual([
      {
        month: '2022-01',
        channel: 'organic',
        landing: '/',
        workspaces: 1,
        published_in_week_one: 1,
        activation_percent: 100,
      },
    ]);
    await db.prepare("UPDATE user SET email = 'test@promptlycms.com'").run();
    expect(await rows()).toEqual([]);
  });
});
