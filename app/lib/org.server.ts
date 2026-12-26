import type { OrgContext } from '~/context';

export const membershipSql = `SELECT o.id AS organizationId, o.name AS organizationName,
       o.slug AS organizationSlug, m.role AS memberRole
FROM member m JOIN organization o ON o.id = m.organization_id
WHERE m.user_id = ?`;

export const getActiveOrganization = (
  db: D1Database,
  userId: string,
  activeOrganizationId: string | null,
) =>
  db
    .prepare(
      `${membershipSql}
       ORDER BY m.organization_id = ? DESC, m.rowid
       LIMIT 1`,
    )
    .bind(userId, activeOrganizationId)
    .first<OrgContext>();
