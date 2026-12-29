import { type Collection, collectionSchema } from '~/lib/validations/sharing';

// These public, original examples contain no customer or workspace data.
const starters: Collection[] = [
  {
    id: 'customer-support',
    title: 'Customer support',
    description:
      'Reply to late deliveries and turn a long ticket into a clear handover.',
    examples: [
      {
        name: 'Late delivery reply',
        body: `Write a short reply to this delivery query. Acknowledge the delay once. Ask for the order number only if it is missing. Never promise an arrival time or a refund.\n\nCustomer message\n\${ticket}`,
      },
      {
        name: 'Shift handover',
        body: `Prepare a handover for the next support agent. Summarise the issue in one sentence, list actions already taken, then name the remaining question. Use only the supplied notes. Leave out contact information.\n\nNotes\n\${notes}`,
      },
    ],
  },
  {
    id: 'ecommerce',
    title: 'Ecommerce',
    description:
      'Give shoppers useful product details without inventing features or making unsupported claims.',
    examples: [
      {
        name: 'Product detail page',
        body: `Write a two-sentence introduction to \${product} for a first-time buyer. Use the specifications to explain one practical benefit. Follow it with three short facts from the list. Leave out prices, warranties and unsupported claims.\n\nSpecifications\n\${facts}`,
      },
      {
        name: 'Choosing between two products',
        body: `Help a shopper decide between the two products below. Give one reason to choose each and flag one missing detail that would help them decide. Compare only what the descriptions support.\n\nFirst option\n\${first}\n\nSecond option\n\${second}`,
      },
    ],
  },
  {
    id: 'recruitment',
    title: 'Recruitment',
    description:
      'Help applicants prepare for a conversation and understand the interview process.',
    examples: [
      {
        name: 'Interview invitation',
        body: `Write a welcoming invitation to interview for \${role}. Include the supplied schedule and format, explain what to prepare, and give the candidate an opportunity to request accommodations. Use placeholders for missing logistics.\n\nDetails\n\${details}`,
      },
      {
        name: 'Candidate FAQ',
        body: `Turn the supplied public role description into five concise questions and answers about the day-to-day work and hiring process. State when information is missing. Do not infer company policy.\n\nRole description\n\${description}`,
      },
    ],
  },
  {
    id: 'marketing',
    title: 'Product marketing',
    description:
      'Turn a release into a customer announcement and a concise onboarding message.',
    examples: [
      {
        name: 'What changed',
        body: `Turn these engineering release notes into a product announcement. Open with a task customers can now complete. Include one concrete example and a single next step. Keep it under 100 words. Do not include internal ticket numbers.\n\nRelease notes\n\${notes}`,
      },
      {
        name: 'Welcome email',
        body: `Write a welcome email for a new \${product} user. Give a realistic first task based on the supplied quick start. Use a short subject line, two sentences and one action label.\n\nQuick start\n\${guide}`,
      },
    ],
  },
  {
    id: 'sales',
    title: 'Sales discovery',
    description:
      'Prepare discovery questions and follow up with the commitments both sides actually made.',
    examples: [
      {
        name: 'Discovery questions',
        body: `Use the prospect’s brief to draft four open-ended questions about the workflow, current pain, success criteria and timing. Omit questions already answered in the brief. Avoid assumptions about budget.\n\nBrief\n\${brief}`,
      },
      {
        name: 'Meeting follow-up',
        body: `Draft a concise follow-up email based on the meeting notes. Separate commitments from ideas for discussion. Give each agreed action an owner and a date only when explicitly provided. End with a request to correct any misunderstanding.\n\nMeeting notes\n\${notes}`,
      },
    ],
  },
];

export const listedCollections = async (db: D1Database) => {
  const { results } = await db
    .withSession('first-primary')
    .prepare(
      `SELECT id,title,description,json_array_length(examples) AS count FROM prompt_collection WHERE status='approved' ORDER BY created_at DESC LIMIT 500`,
    )
    .all<{ id: string; title: string; description: string; count: number }>();
  return [
    ...starters.map(({ id, title, description, examples }) => ({
      id,
      title,
      description,
      count: examples.length,
    })),
    ...results,
  ];
};

export const readCollection = async (
  db: D1Database,
  id: string,
): Promise<Collection> => {
  const starter = starters.find((s) => s.id === id);
  if (starter) return starter;
  const row = await db
    .withSession('first-primary')
    .prepare(
      `SELECT title,description,examples FROM prompt_collection WHERE id=? AND status='approved'`,
    )
    .bind(id)
    .first<{ title: string; description: string; examples: string }>();
  if (!row)
    throw new Response('This collection is unavailable.', { status: 404 });
  return {
    id,
    ...collectionSchema.parse({ ...row, examples: JSON.parse(row.examples) }),
  };
};

export const exampleFrom = async (db: D1Database, id: string, item: string) => {
  const collection = await readCollection(db, id);
  const example = collection.examples[Number(item)];
  if (!/^\d$/.test(item) || !example)
    throw new Response('This example is unavailable.', { status: 404 });
  return { example, title: collection.title, id };
};
