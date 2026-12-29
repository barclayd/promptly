import { nanoid } from 'nanoid';
import type { RouterContextProvider } from 'react-router';
import { cloudflareContext, orgContext, sessionContext } from '~/context';
import type {
  CollectionInput,
  Review,
  ReviewInput,
  Vote,
} from '~/lib/validations/sharing';

const day = 86_400_000;
const maxVotes = 100;
const digest = async (secret: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)),
    ),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');

export const sharingAdmin = (context: Readonly<RouterContextProvider>) => {
  const org = context.get(orgContext);
  const user = context.get(sessionContext)?.user;
  if (!user || !org || !['owner', 'admin'].includes(org.memberRole))
    throw new Response('Workspace admin access required', { status: 403 });
  return {
    org: org.organizationId,
    user: user.id,
    db: context.get(cloudflareContext).env.promptly,
  };
};

export const readSharingForm = async (request: Request) => {
  if (request.method !== 'POST') throw new Response(null, { status: 405 });
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    throw new Response(null, { status: 403 });
  const reader = request.body?.getReader();
  if (!reader) throw new Response(null, { status: 400 });
  // Bound chunked transfers too. Request.formData() would buffer the entire body.
  const bytes = new Uint8Array(150_000);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > bytes.length) {
      await reader.cancel();
      throw new Response(null, { status: 413 });
    }
    bytes.set(value, size);
    size += value.byteLength;
  }
  try {
    return await new Response(bytes.subarray(0, size), {
      headers: { 'Content-Type': request.headers.get('Content-Type') ?? '' },
    }).formData();
  } catch {
    throw new Response(null, { status: 400 });
  }
};

type Admin = ReturnType<typeof sharingAdmin>;
export const adminGuard = `EXISTS(SELECT organization_id FROM member WHERE organization_id=? AND user_id=? GROUP BY organization_id HAVING count(*)=1 AND max(role) IN ('owner','admin'))`;

export const shareReview = async (
  { db, org, user }: Admin,
  input: ReviewInput,
) => {
  const id = nanoid();
  const secret = nanoid(36);
  const now = Date.now();
  const expiresAt = now + Number(input.days) * day;
  const result = await db
    .prepare(`INSERT INTO prompt_review
    (id,organization_id,secret_hash,question,reply_a,reply_b,created_at,expires_at)
    SELECT ?,?,?,?,?,?,?,? WHERE ${adminGuard}
    AND (SELECT count(*) FROM prompt_review WHERE organization_id=? AND expires_at>?)<30`)
    .bind(
      id,
      org,
      await digest(secret),
      input.question,
      input.a,
      input.b,
      now,
      expiresAt,
      org,
      user,
      org,
      now,
    )
    .run();
  // The secret stays out of HTTP URLs, logs, referrers and D1.
  return result.meta.changes === 1
    ? { link: `/review/${id}#${secret}`, expiresAt }
    : null;
};

export const submitCollection = async (
  { db, org, user }: Admin,
  input: CollectionInput,
) => {
  const result = await db
    .prepare(`INSERT INTO prompt_collection
    (id,organization_id,title,description,examples,created_at)
    SELECT ?,?,?,?,?,? WHERE ${adminGuard}
    AND (SELECT count(*) FROM prompt_collection WHERE organization_id=?)<20`)
    .bind(
      nanoid(),
      org,
      input.title,
      input.description,
      JSON.stringify(input.examples),
      Date.now(),
      org,
      user,
      org,
    )
    .run();
  return result.meta.changes === 1;
};

export const removeShare = async (
  { db, org, user }: Admin,
  kind: 'review' | 'collection',
  id: string,
) => {
  const table = kind === 'review' ? 'prompt_review' : 'prompt_collection';
  const result = await db
    .prepare(
      `DELETE FROM ${table} WHERE id=? AND organization_id=? AND ${adminGuard}`,
    )
    .bind(id, org, org, user)
    .run();
  // D1 also counts rows removed by ON DELETE CASCADE.
  return result.meta.changes > 0;
};

export const sharingDashboard = async ({ db, org, user }: Admin) => {
  const [reviews, collections] = await db.batch([
    db
      .prepare(`SELECT r.id, r.question, r.reply_a AS a, r.reply_b AS b, r.expires_at AS expiresAt,
      (SELECT json_group_array(json_object('choice',v.choice,'feedback',v.feedback))
       FROM prompt_vote v WHERE v.review_id=r.id) AS replies
      FROM prompt_review r WHERE r.organization_id=? AND r.expires_at>? AND ${adminGuard} ORDER BY r.created_at DESC`)
      .bind(org, Date.now(), org, user),
    db
      .prepare(
        `SELECT id,title,status FROM prompt_collection WHERE organization_id=? AND ${adminGuard} ORDER BY created_at DESC`,
      )
      .bind(org, org, user),
  ]);
  const rows = reviews.results as Array<
    Review & { id: string; replies: string }
  >;
  return {
    reviews: rows.map(({ replies, ...item }) => ({
      ...item,
      votes: JSON.parse(replies) as Pick<Vote, 'choice' | 'feedback'>[],
    })),
    collections: collections.results as {
      id: string;
      title: string;
      status: 'pending' | 'approved' | 'declined';
    }[],
  };
};

export const getReview = async (db: D1Database, id: string, secret: string) =>
  db
    .withSession('first-primary')
    .prepare(`SELECT question, reply_a AS a,reply_b AS b,expires_at AS expiresAt
    FROM prompt_review WHERE id=? AND secret_hash=? AND expires_at>?`)
    .bind(id, await digest(secret), Date.now())
    .first<Review>();

export const vote = async (
  db: D1Database,
  id: string,
  secret: string,
  input: Vote,
) => {
  const now = Date.now();
  const result = await db
    .prepare(`INSERT OR IGNORE INTO prompt_vote
    (review_id,receipt,choice,feedback,created_at)
    SELECT id,?,?,?,? FROM prompt_review WHERE id=? AND secret_hash=? AND expires_at>?
    AND (SELECT count(*) FROM prompt_vote WHERE review_id=?)<?`)
    .bind(
      input.receipt,
      input.choice,
      input.feedback,
      now,
      id,
      await digest(secret),
      now,
      id,
      maxVotes,
    )
    .run();
  return result.meta.changes === 1;
};

export const cleanupReviews = (db: D1Database) =>
  db
    .prepare(
      'DELETE FROM prompt_review WHERE id IN (SELECT id FROM prompt_review WHERE expires_at<=? LIMIT 50)',
    )
    .bind(Date.now())
    .run();
