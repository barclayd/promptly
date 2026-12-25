import { nanoid } from 'nanoid';
import { readEntry } from './acquisition';
import { marketingOrigin } from './marketing';

// Event names are fixed, the optional cookie is strictly validated and the
// Worker never reads a request body. These counts measure actions, not people.
export const marketingEvent = (request: Request, path: string) => {
  if (
    request.method !== 'POST' ||
    request.headers.get('Origin') !== marketingOrigin
  ) {
    return new Response(null, { status: 403 });
  }
  const event = path.split('/').at(-1);
  const entry = readEntry(request.headers.get('cookie') ?? '');
  if (entry && event && ['entry', 'signup', 'sales'].includes(event)) {
    console.info({ event: `marketing_${event}`, ...entry });
  }
  return new Response(null, { status: 204 });
};

export const recordWorkspaceEntry = async (
  request: Request,
  db: D1Database,
  userId: string,
  workspace: string,
) => {
  const entry = readEntry(request.headers.get('cookie') ?? '');
  if (!entry) return;
  try {
    const now = Date.now();
    await db
      .prepare(
        `INSERT INTO user_state (id, user_id, key, value, created_at, updated_at)
       VALUES (?, ?, 'signup-source', ?, ?, ?)
       ON CONFLICT(user_id, key) DO NOTHING`,
      )
      .bind(nanoid(), userId, JSON.stringify({ ...entry, workspace }), now, now)
      .run();
  } catch {
    // Measurement must never prevent account creation.
    console.warn('Could not save signup source');
  }
};
