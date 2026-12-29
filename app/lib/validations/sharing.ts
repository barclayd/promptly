import { z } from 'zod';

// Extra protection against accidentally pasting credentials into a snapshot.
// Restrict the payload to explicit plain-text fields and still require a human check.
const looksPrivate =
  /(?:\/review\/[\w-]{21}#[\w-]{36}|\b(?:sk[-_]|pk_live_|promptly_(?:mcp_)?|gh[pousr]_|github_pat_|AKIA|AIza)[\w-]{10,}|\bbearer\s+[\w.-]{10,}|-----BEGIN .*PRIVATE KEY-----|\b(?:api[_ -]?key|password|secret|access[_ -]?token)\s*[:=]\s*\S{5,}|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b)/i;
const plain = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine(
      (s) => !looksPrivate.test(s),
      'Remove email addresses, private review links and credentials first.',
    );
export const reviewSchema = z
  .strictObject({
    question: plain(180, 4),
    a: plain(5000),
    b: plain(5000),
    days: z.enum(['1', '3', '7']),
  })
  .refine(({ a, b }) => a !== b, 'Use two different replies.');
export type ReviewInput = z.infer<typeof reviewSchema>;
export type Review = Pick<ReviewInput, 'question' | 'a' | 'b'> & {
  expiresAt: number;
};
export const voteSchema = z.strictObject({
  choice: z.enum(['A', 'B']),
  feedback: plain(600, 0),
  receipt: z.string().uuid(),
});
export type Vote = z.infer<typeof voteSchema>;
export const collectionSchema = z.strictObject({
  title: plain(72, 3),
  description: plain(220, 12),
  examples: z
    .array(z.strictObject({ name: plain(80, 2), body: plain(3500, 10) }))
    .min(1)
    .max(6),
});
export type CollectionInput = z.infer<typeof collectionSchema>;
export type Collection = CollectionInput & { id: string };
export const sharingActionSchema = z.discriminatedUnion('intent', [
  z.strictObject({
    intent: z.literal('review'),
    review: reviewSchema,
    confirmed: z.literal(true),
  }),
  z.strictObject({
    intent: z.literal('collection'),
    collection: collectionSchema,
    confirmed: z.literal(true),
  }),
  z.strictObject({
    intent: z.literal('remove'),
    kind: z.enum(['review', 'collection']),
    id: z.string().min(1).max(80),
  }),
]);
export type SharingAction = z.infer<typeof sharingActionSchema>;
