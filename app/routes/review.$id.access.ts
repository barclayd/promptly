import { z } from 'zod';
import { cloudflareContext } from '~/context';
import { getReview, readSharingForm, vote } from '~/lib/sharing.server';
import { voteSchema } from '~/lib/validations/sharing';
import type { Route } from './+types/review.$id.access';

const keySchema = z.string().regex(/^[\w-]{36}$/);
export const action = async ({
  request,
  context,
  params,
}: Route.ActionArgs) => {
  const form = await readSharingForm(request);
  const key = keySchema.safeParse(form.get('key'));
  const db = context.get(cloudflareContext).env.promptly;
  const missing = () =>
    Response.json(
      { error: 'This review is unavailable or has expired.' },
      { status: 404 },
    );
  if (!key.success || !/^[-\w]{21}$/.test(params.id)) return missing();
  const snapshot = await getReview(db, params.id, key.data);
  if (!snapshot) return missing();
  const path = `/review/${params.id}/access`;
  const voted =
    request.headers
      .get('Cookie')
      ?.split(';')
      .some((item) => item.trim() === 'promptly_voted=1') ?? false;
  if (form.get('intent') === 'open') return Response.json({ snapshot, voted });
  if (voted) return Response.json({ voted: true });
  const input = voteSchema.safeParse({
    choice: form.get('choice'),
    receipt: form.get('receipt'),
    feedback: form.get('feedback'),
  });
  if (form.get('intent') !== 'vote' || !input.success)
    return Response.json(
      { error: 'Choose a reply and remove any sensitive details.' },
      { status: 400 },
    );
  const recorded = await vote(db, params.id, key.data, input.data);
  if (!recorded)
    return Response.json(
      { error: 'The review has closed or your vote was already recorded.' },
      { status: 409 },
    );
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return Response.json(
    { voted: true },
    {
      headers: {
        'Set-Cookie': `promptly_voted=1; HttpOnly; SameSite=Strict; Path=${path}; Max-Age=${Math.ceil((snapshot.expiresAt - Date.now()) / 1000)}${secure}`,
      },
    },
  );
};
