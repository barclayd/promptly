import { marketingOrigin } from './marketing';
import { roundIndex, rounds, weekIndex } from './reply-challenge';

export const recordReplyVote = async (request: Request, db: D1Database) => {
  const match = new URL(request.url).pathname.match(
    /^\/api\/challenge\/(0|[1-9]\d?)\/([ABC])$/,
  );
  if (
    request.method !== 'POST' ||
    request.headers.get('Origin') !== marketingOrigin ||
    !match ||
    +match[1] >= rounds.length
  )
    return new Response(null, { status: 403 });
  await db
    .prepare(
      'INSERT INTO reply_votes (scenario, choice, votes) VALUES (?, ?, 1) ON CONFLICT(scenario, choice) DO UPDATE SET votes=votes+1',
    )
    .bind(+match[1], match[2])
    .run();
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': marketingOrigin,
      'Cache-Control': 'no-store',
    },
  });
};

const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

export const challengeFeed = (now = Date.now()) => {
  const current = weekIndex(now);
  const url = `${marketingOrigin}/challenge`;
  const entries = Array.from(
    { length: Math.min(rounds.length, current + 1) },
    (_, offset) => {
      const week = current - offset;
      const index = roundIndex(week);
      const [topic, ticket] = rounds[index];
      const date = new Date(Date.UTC(2026, 11, 28) + week * 604800000);
      return `<item><title>${escapeXml(topic)} · Which reply would you ship?</title><link>${url}#case-${index + 1}</link><guid isPermaLink="false">promptly-challenge-${week}</guid><pubDate>${date.toUTCString()}</pubDate><description>${escapeXml(ticket)}</description></item>`;
    },
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Promptly · Which reply would you ship?</title><link>${url}</link><description>Compare two replies to one fictional support ticket every Monday.</description>${entries.join('')}</channel></rss>`,
    {
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=600',
      },
    },
  );
};
