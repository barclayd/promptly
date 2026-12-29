import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { recordToolSignup } from '../../app/lib/acquisition.server';
import { toolPaths } from '../../app/lib/marketing';
import {
  applyAuthoringFixtureMigration,
  withAuthoringDatabase,
} from '../fixtures/authoring-database';

const cookie = (tool: string) =>
  `promptly_entry=agency:/guides:${Math.floor(Date.now() / 1000) + 3600}:${tool}`;

test('signup attribution is optional, immutable and separate from workspace creation', async () => {
  await withAuthoringDatabase(async (db) => {
    await db
      .prepare(
        "INSERT INTO user (id, name, email) VALUES ('new-user', 'New user', 'new@example.com')",
      )
      .run();
    const user = {
      id: 'new-user',
      createdAt: new Date('2026-12-31T10:15:00.123Z'),
    };
    const tool = '/tools/prompt-diff';
    // Analytics storage unavailable. Account creation must still succeed.
    await recordToolSignup(db, user, cookie(tool));
    await applyAuthoringFixtureMigration(db, '0017_add_user_state_table.sql');
    const saved = async () =>
      (await db.prepare('SELECT key, value, created_at FROM user_state').all())
        .results;
    for (const value of [
      '',
      'promptly_entry=organic:/tools/prompt-diff',
      cookie('/tools'),
      cookie(`${tool}?sensitive`),
    ])
      await recordToolSignup(db, user, value);
    expect(await saved()).toEqual([]);
    await recordToolSignup(db, user, cookie(tool));
    await recordToolSignup(
      db,
      { ...user, createdAt: new Date() },
      cookie('/tools/json-schema-builder'),
    );
    expect(await saved()).toEqual([
      { key: 'signup-tool', value: tool, created_at: user.createdAt.getTime() },
    ]);
    await db.prepare("DELETE FROM user WHERE id = 'new-user'").run();
    expect(await saved()).toEqual([]);
  });
});

test('tool reports split new accounts from mature cohorts and count each actual publisher once', async () => {
  await withAuthoringDatabase(async (db) => {
    await applyAuthoringFixtureMigration(db, '0017_add_user_state_table.sql');
    const sql = await readFile('scripts/tool-activation.sql', 'utf8');
    const today = Date.UTC(2027, 4, 1);
    const day = 86400000;
    const week = 7 * day;
    const cost = '/tools/prompt-cost-calculator';
    const diff = '/tools/prompt-diff';
    const signup = async (
      id: string,
      tool: string,
      age: number,
      email = `${id}@fictional.test`,
    ) => {
      const createdAt = new Date(today - age);
      await db
        .prepare(
          'INSERT INTO user (id, name, email, created_at) VALUES (?, ?, ?, ?)',
        )
        .bind(id, id, email, createdAt.getTime())
        .run();
      await recordToolSignup(db, { id, createdAt }, cookie(tool));
    };
    const publish = async (id: string, actor: string, age: number | null) => {
      // All the prompts belong to the same team and their author is Alice.
      await db
        .prepare(`INSERT INTO prompt_version
        (id, prompt_id, system_message, user_message, created_by, published_by, published_at)
        VALUES (?, 'prompt', '', '', 'alice', ?, ?)`)
        .bind(id, actor, age === null ? null : today - age)
        .run();
    };

    await signup('today', cost, 0);
    await signup('recent', cost, week);
    await publish('early', 'recent', 1);
    await signup('just-eligible', cost, week + 1);
    await publish('same-instant', 'just-eligible', week + 1);
    await publish('repeat', 'just-eligible', week);
    await signup('last-instant', cost, week * 2);
    await publish('in-time', 'last-instant', week + 1);
    await signup('late', cost, 9 * day);
    await publish('at-deadline', 'late', 2 * day);
    await signup('teammate', diff, 10 * day);
    await publish('draft', 'teammate', null);
    await publish('before', 'teammate', 11 * day);
    await publish('someone-else', 'alice', 9 * day);
    await signup('previous', diff, week * 3);
    await publish('earlier-cohort', 'previous', 20 * day);
    await signup('oldest', diff, 63 * day);
    await signup('outside', diff, 63 * day + 1);
    await signup('internal', diff, 9 * day, 'test+qa@promptlycms.com');
    await signup('example', diff, 2 * day, 'qa@example.com');
    const { results } = await db
      .prepare(sql.replace("'now'", "'2027-05-01 09:00:00'"))
      .all();
    expect(results).toHaveLength(toolPaths.length * 4);
    const row = (tool: string, days = 7, period = 'latest') =>
      results.find(
        (r) => r.tool === tool && r.period === period && r.days === days,
      );
    for (const path of toolPaths) expect(row(path)).toBeDefined();
    expect(row(cost)).toEqual({
      tool: cost,
      days: 7,
      period: 'latest',
      signup_from: '2027-04-24',
      signup_through: '2027-04-30',
      signup_coverage: 'full',
      signups: 1,
      cohort_from: '2027-04-17',
      cohort_through: '2027-04-23',
      cohort_coverage: 'full',
      eligible_signups: 3,
      first_publishers: 2,
      activation_percent: 66.7,
    });
    expect(row(diff)).toMatchObject({
      signups: 0,
      eligible_signups: 1,
      first_publishers: 0,
      activation_percent: 0,
    });
    expect(row(diff, 7, 'previous')).toMatchObject({
      signups: 1,
      eligible_signups: 1,
      first_publishers: 1,
      activation_percent: 100,
    });
    expect(row(diff, 28)).toMatchObject({
      signups: 2,
      eligible_signups: 2,
      first_publishers: 1,
      activation_percent: 50,
    });
    expect(row(diff, 28, 'previous')).toMatchObject({ eligible_signups: 1 });
    expect(row('/tools/json-schema-builder')).toMatchObject({
      signups: 0,
      eligible_signups: 0,
      first_publishers: 0,
      activation_percent: null,
    });
    const launchWeek = await db
      .prepare(sql.replace("'now'", "'2027-01-04 09:00:00'"))
      .first();
    expect(launchWeek).toMatchObject({
      signup_coverage: 'partial',
      signups: 0,
      cohort_coverage: 'unavailable',
      eligible_signups: null,
      first_publishers: null,
      activation_percent: null,
    });
  });
});
