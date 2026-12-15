// Both the emailed link and the older team route can pass through login.
export const inviteIdFromTarget = (target: string) =>
  /^\/(?:invite|team\/accept-invitation)\/([\w-]+)\/?(?:[?#].*)?$/.exec(
    target,
  )?.[1];

export const pendingInvitations = async (db: D1Database, email: string) => {
  // Better Auth writes ISO dates. Older invitations have millisecond timestamps.
  const { results } = await db
    .prepare(
      `SELECT id FROM invitation
       WHERE email = ? COLLATE NOCASE AND status = 'pending'
         AND CASE WHEN typeof(expires_at) = 'text'
           THEN unixepoch(expires_at, 'subsec') * 1000 ELSE expires_at END > ?
       ORDER BY created_at DESC, id LIMIT 2`,
    )
    .bind(email, Date.now())
    .all<{ id: string }>();
  return results;
};
