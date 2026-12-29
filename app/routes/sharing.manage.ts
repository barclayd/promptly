import {
  readSharingForm,
  removeShare,
  shareReview,
  sharingAdmin,
  submitCollection,
} from '~/lib/sharing.server';
import { sharingActionSchema } from '~/lib/validations/sharing';
import type { Route } from './+types/sharing.manage';

const failure = (error: string) => Response.json({ error }, { status: 400 });
export const action = async ({ request, context }: Route.ActionArgs) => {
  const admin = sharingAdmin(context);
  const form = await readSharingForm(request);
  if (form.get('workspace') !== admin.org)
    return failure('Your workspace changed. Refresh to continue.');
  let submitted: unknown;
  try {
    submitted = JSON.parse(String(form.get('payload')));
  } catch {
    return failure('Invalid request.');
  }
  const result = sharingActionSchema.safeParse(submitted);
  if (!result.success)
    return failure('Check the fields and remove any sensitive details.');
  const input = result.data;
  if (input.intent === 'review') {
    const review = await shareReview(admin, input.review);
    return review
      ? Response.json(review)
      : failure('Unable to share. Each workspace can have 30 active reviews.');
  }
  if (input.intent === 'collection') {
    const saved = await submitCollection(admin, input.collection);
    return saved
      ? Response.json({ ok: true })
      : failure('Unable to submit. Each workspace can have 20 collections.');
  }
  const deleted = await removeShare(admin, input.kind, input.id);
  return deleted
    ? Response.json({ ok: true })
    : failure('This link is no longer available.');
};
