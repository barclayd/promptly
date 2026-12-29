import { nanoid } from 'nanoid';
import { readEntry, readSignupTool } from './acquisition';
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

const saveAttribution = async (
  db: D1Database,
  userId: string,
  key: 'signup-tool' | 'signup-source',
  value: string,
  started: number,
) => {
  try {
    await db
      .prepare(
        `INSERT INTO user_state (id, user_id, key, value, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO NOTHING`,
      )
      .bind(nanoid(), userId, key, value, started, started)
      .run();
  } catch {
    // Measurement must never prevent account creation.
    console.warn('Could not save signup attribution');
  }
};

// Only run on account creation. A later login, workspace or invitation
// cannot add a tool to a signup or move the start of its seven-day window.
export const recordToolSignup = async (
  db: D1Database,
  user: { id: string; createdAt: Date },
  cookies: string,
) => {
  const tool = readSignupTool(cookies);
  if (tool) {
    await saveAttribution(
      db,
      user.id,
      'signup-tool',
      tool,
      user.createdAt.getTime(),
    );
  }
};

export const recordWorkspaceEntry = async (
  request: Request,
  db: D1Database,
  userId: string,
  workspace: string,
) => {
  const entry = readEntry(request.headers.get('cookie') ?? '');
  if (entry) {
    await saveAttribution(
      db,
      userId,
      'signup-source',
      JSON.stringify({ ...entry, workspace }),
      Date.now(),
    );
  }
};
