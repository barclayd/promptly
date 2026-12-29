import { createContext } from 'react-router';
import type { OrgContext } from '~/context';
import { membershipSql } from './org.server';

export type Composer = { name: string; content: string | null };

export const dashboardContext = createContext<{
  root: D1Result[];
  composer: Composer | null;
} | null>(null);

// A loader can bind an already verified workspace. In the dashboard batch
// every statement must instead pick the same current membership as middleware.
type Scope = string | { membership: string; args: string[] };

const workspace = (scope: Scope) =>
  typeof scope === 'string'
    ? { sql: '?', args: [scope] }
    : {
        sql: `(SELECT organizationId FROM (${scope.membership}))`,
        args: scope.args,
      };

export const rootStatements = (
  db: D1Database,
  userId: string,
  scope: Scope,
) => {
  const { sql, args } = workspace(scope);
  const period = new Date().toISOString().slice(0, 7);

  return [
    db
      .prepare(`SELECT id, plan, status, trial_end, period_end, cancel_at_period_end
                FROM subscription WHERE organization_id = ${sql} LIMIT 1`)
      .bind(...args),
    db
      .prepare(`SELECT COUNT(*) as count FROM prompt
                WHERE organization_id = ${sql} AND deleted_at IS NULL`)
      .bind(...args),
    db
      .prepare(
        `SELECT COUNT(*) as count FROM member WHERE organization_id = ${sql}`,
      )
      .bind(...args),
    db
      .prepare(
        `SELECT count FROM api_usage WHERE organization_id = ${sql} AND period = ?`,
      )
      .bind(...args, period),
    db
      .prepare(
        `SELECT enabled_models FROM llm_api_key WHERE organization_id = ${sql}`,
      )
      .bind(...args),
    db
      .prepare(
        "SELECT key, value FROM user_state WHERE user_id = ? AND key NOT IN ('signup-source', 'signup-tool')",
      )
      .bind(userId),
  ];
};

export const composerStatement = (db: D1Database, scope: Scope) => {
  const { sql, args } = workspace(scope);

  // Only sort versions for the latest composer that has a preview.
  return db
    .prepare(
      `SELECT c.name, cv.content
       FROM (
         SELECT id, name FROM composer
         WHERE organization_id = ${sql} AND deleted_at IS NULL
           AND EXISTS (
             SELECT 1 FROM composer_version
             WHERE composer_id = composer.id
             LIMIT 1
           )
         ORDER BY updated_at DESC
         LIMIT 1
       ) c
       JOIN composer_version cv ON cv.id = (
         SELECT id FROM composer_version
         WHERE composer_id = c.id
         ORDER BY major DESC, minor DESC, patch DESC
         LIMIT 1
       )`,
    )
    .bind(...args);
};

export const getDashboardData = async (
  db: D1Database,
  userId: string,
  activeId: string | null,
  recordBatch?: (results: D1Result[]) => void,
) => {
  // Match the preferred workspace directly, or take the first membership.
  // Let middleware handle stale preferences through its normal fallback.
  const scope = {
    membership: `${membershipSql}
      ${activeId === null ? '' : 'AND m.organization_id = ?'}
      ORDER BY m.rowid LIMIT 1`,
    args: activeId === null ? [userId] : [userId, activeId],
  };
  const results = await db.batch([
    db.prepare(scope.membership).bind(...scope.args),
    composerStatement(db, scope),
    ...rootStatements(db, userId, scope),
  ]);

  recordBatch?.(results);
  const [membership, preview, ...root] = results;
  const org = membership.results[0] as OrgContext | undefined;
  const composer = (preview.results[0] as Composer | undefined) ?? null;
  return org ? { org, root, composer } : null;
};
