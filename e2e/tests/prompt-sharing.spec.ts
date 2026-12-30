import {
  listedCollections,
  readCollection,
} from '../../app/lib/collections.server';
import {
  cleanupReviews,
  getReview,
  removeShare,
  shareReview,
  sharingDashboard,
  submitCollection,
  vote,
} from '../../app/lib/sharing.server';
import {
  reviewSchema,
  sharingActionSchema,
} from '../../app/lib/validations/sharing';
import {
  applyAuthoringFixtureMigration,
  withAuthoringDatabase,
} from '../fixtures/authoring-database';
import { expect, test } from '../fixtures/base';

test('sharing requires consent and excludes credentials, email addresses and extra fields', () => {
  const review = {
    question: 'Which reply?',
    a: 'First',
    b: 'Second',
    days: '1',
  };
  const request = { intent: 'review', review };
  expect(sharingActionSchema.safeParse(request).success).toBe(false);
  expect(
    sharingActionSchema.safeParse({ ...request, confirmed: true }).success,
  ).toBe(true);
  for (const fields of [
    { a: 'sk-notarealcredential' },
    { b: 'Fake@example.com' },
    { b: `/review/${'a'.repeat(21)}#${'b'.repeat(36)}` },
    { system: 'Sensitive' },
    { b: 'First' },
    { days: '30' },
  ]) {
    expect(reviewSchema.safeParse({ ...review, ...fields }).success).toBe(
      false,
    );
  }
});

test('review tokens, votes, expiration and collection moderation respect workspace boundaries', async () => {
  await withAuthoringDatabase(async (db) => {
    await applyAuthoringFixtureMigration(db, '0032_prompt_sharing.sql');
    await db
      .prepare(
        "INSERT INTO member(id,organization_id,user_id,role,created_at) VALUES ('membership','workspace','alice','owner',1), ('other','foreign','alice','member',1)",
      )
      .run();
    const admin = { db, user: 'alice', org: 'workspace' };
    const other = { ...admin, org: 'foreign' };
    const review = {
      question: 'Which reply works?',
      a: 'First',
      b: 'Second',
      days: '3' as const,
    };
    expect(await shareReview(other, review)).toBeNull();
    const created = await shareReview(admin, review);
    if (!created) throw new Error('Missing link');
    const [id, key] = created.link.slice('/review/'.length).split('#');
    expect(await getReview(db, id, 'invalid')).toBeNull();
    expect(await getReview(db, id, key)).toEqual({
      question: review.question,
      a: review.a,
      b: review.b,
      expiresAt: created.expiresAt,
    });
    const input = {
      choice: 'A' as const,
      feedback: 'Very clear',
      receipt: crypto.randomUUID(),
    };
    expect(await vote(db, id, 'invalid', input)).toBe(false);
    expect(await vote(db, id, key, input)).toBe(true);
    expect(await vote(db, id, key, input)).toBe(false);
    const data = await sharingDashboard(admin);
    expect(JSON.stringify(data)).not.toContain(key);
    expect(data.reviews[0].votes).toEqual([
      { choice: 'A', feedback: input.feedback },
    ]);
    expect(await removeShare(other, 'review', id)).toBe(false);
    await db
      .prepare(
        "INSERT INTO member (id,organization_id,user_id,role,created_at) VALUES ('duplicate','workspace','alice','member',2)",
      )
      .run();
    expect((await sharingDashboard(admin)).reviews).toHaveLength(0);
    expect(await shareReview(admin, review)).toBeNull();
    await db.prepare("DELETE FROM member WHERE id='duplicate'").run();
    await db.prepare('UPDATE prompt_review SET expires_at=0').run();
    expect(await getReview(db, id, key)).toBeNull();
    expect(
      await vote(db, id, key, { ...input, receipt: crypto.randomUUID() }),
    ).toBe(false);
    await cleanupReviews(db);
    expect(await db.prepare('SELECT * FROM prompt_vote').first()).toBeNull();

    const collection = {
      title: 'My examples',
      description: 'An original template',
      examples: [{ name: 'Example', body: 'A safe preview.' }],
    };
    expect(await submitCollection(other, collection)).toBe(false);
    expect(await submitCollection(admin, collection)).toBe(true);
    const entry = (await sharingDashboard(admin)).collections[0];
    expect(entry.status).toBe('pending');
    expect(
      (await listedCollections(db)).some((row) => row.id === entry.id),
    ).toBe(false);
    await expect(readCollection(db, entry.id)).rejects.toMatchObject({
      status: 404,
    });
    await db
      .prepare("UPDATE prompt_collection SET status='approved' WHERE id=?")
      .bind(entry.id)
      .run();
    expect(await readCollection(db, entry.id)).toEqual({
      ...collection,
      id: entry.id,
    });
    expect(await removeShare(other, 'collection', entry.id)).toBe(false);
    expect(await removeShare(admin, 'collection', entry.id)).toBe(true);
    await expect(readCollection(db, entry.id)).rejects.toMatchObject({
      status: 404,
    });
  });
});

test('public examples support local input, controlled attribution and private draft handoff', async ({
  page,
  request,
}) => {
  const response = await page.goto('/collections');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['x-robots-tag']).toBeUndefined();
  expect(response?.headers()['content-security-policy']).toContain(
    "frame-ancestors 'none'",
  );
  await page.getByRole('link', { name: /Customer support/ }).click();
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://app.promptlycms.com/collections/customer-support',
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'max-image-preview:large',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://app.promptlycms.com/collections/customer-support',
  );
  await page.getByLabel('ticket', { exact: true }).fill('Order 21 is missing');
  await expect(page.locator('mark').first()).toHaveText('Order 21 is missing');
  await page
    .getByRole('button', { name: 'Embed', exact: true })
    .first()
    .click();
  await page.getByRole('checkbox').uncheck();
  await expect(page.getByLabel('Embed code')).toHaveValue(/credit=0/);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Copy to workspace' }).first().click();
  await expect(page).toHaveURL(/\/login\?redirectTo=.*sharing/);
  const embed = await page.goto('/embed/customer-support/0?credit=0');
  expect(embed?.headers()['x-robots-tag']).toContain('noindex');
  expect(embed?.headers()['content-security-policy']).toContain(
    'frame-ancestors https:',
  );
  await expect(
    page.getByRole('heading', { name: 'Late delivery reply' }),
  ).toBeVisible();
  await expect(page.getByRole('link')).toHaveCount(0);
  const sitemap = await request.get('/collections/sitemap.xml');
  expect(await sitemap.text()).toContain(
    'https://app.promptlycms.com/collections/customer-support',
  );
  const missing = await request.get('/collections/unknown');
  expect(missing.status()).toBe(404);
  expect(missing.headers()['x-robots-tag']).toContain('noindex');
});

test('an admin can request a private vote, read feedback and revoke access', async ({
  authenticatedPage: page,
  browser,
}) => {
  const { user } = await (
    await page.request.get('/api/auth/get-session')
  ).json();
  for (const url of [
    '/embed/customer-support/0',
    '/EMBED/customer-support/0',
  ]) {
    const embedded = await page.request.get(url);
    expect(embedded.status()).toBe(200);
    const content = await embedded.text();
    expect(content).not.toContain(user.email);
    expect(content).not.toContain(user.id);
    expect(embedded.headers()['x-robots-tag']).toContain('noindex');
  }
  const question = `Which reply should we send? ${crypto.randomUUID()}`;
  await page.goto('/sharing', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Create review' }).click();
  await page.getByLabel('Question', { exact: true }).fill(question);
  await page
    .getByLabel('Reply A', { exact: true })
    .fill('The order is on its way.');
  await page
    .getByLabel('Reply B', { exact: true })
    .fill('We are checking the delivery date.');
  await page.getByRole('button', { name: 'Preview review' }).click();
  await page.getByRole('dialog').getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create private link' }).click();
  const link = await page.getByLabel('Private review link').inputValue();
  const reviewer = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  try {
    await page.getByRole('link', { name: 'Manage reviews' }).click();
    const url = new URL(link);
    const request = await reviewer.request.post(
      `${url.origin}${url.pathname}/access`,
      {
        headers: { Origin: 'https://another.example' },
        form: { intent: 'open', key: url.hash.slice(1) },
      },
    );
    expect(request.status()).toBe(403);
    const html = await reviewer.goto(link);
    expect(html?.headers()['x-robots-tag']).toContain('noindex');
    expect(html?.headers()['cache-control']).toContain('no-store');
    expect(await html?.text()).not.toContain(question);
    await expect(
      reviewer.getByRole('heading', { name: question }),
    ).toBeVisible();
    await reviewer.getByText('We are checking the delivery date.').click();
    await reviewer
      .getByLabel(/What made the difference/)
      .fill('Sets the right expectations.');
    await reviewer.getByRole('button', { name: 'Send vote' }).click();
    await expect(
      reviewer.getByRole('heading', { name: 'Vote recorded' }),
    ).toBeVisible();
    await reviewer.reload();
    await expect(
      reviewer.getByRole('heading', { name: 'Vote recorded' }),
    ).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText(question, { exact: true }).click();
    await expect(
      page.getByText('Sets the right expectations.').first(),
    ).toBeVisible();
    await page
      .getByRole('button', { name: `Revoke link for ${question}` })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Revoke link' })
      .click();
    await expect(page.getByText(question, { exact: true })).toHaveCount(0);
    await reviewer.reload();
    await expect(
      reviewer.getByRole('heading', { name: 'Review unavailable' }),
    ).toBeVisible();
  } finally {
    await reviewer.close();
  }
});

test('workspace admins can withdraw a submission while it is awaiting moderation', async ({
  authenticatedPage: page,
}) => {
  const name = `Dispatch replies ${crypto.randomUUID()}`;
  await page.goto('/sharing', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Submit a collection' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Collection name').fill(name);
  await modal.getByLabel('Description').fill('Send a shipping update.');
  await modal.getByLabel('Prompt name').fill('Parcel update');
  await modal
    .getByLabel('User prompt')
    .fill('Write a customer-friendly summary of the parcel status.');
  await modal.getByRole('button', { name: 'Preview collection' }).click();
  await expect(modal.getByText(name)).toBeVisible();
  await modal.getByRole('checkbox').check();
  await modal.getByRole('button', { name: 'Submit for approval' }).click();
  await modal.getByRole('button', { name: 'Done' }).click();
  const remove = page.getByRole('button', {
    name: `Remove collection for ${name}`,
  });
  await expect(remove).toBeVisible();
  const publicPage = await page.request.get('/collections');
  expect(await publicPage.text()).not.toContain(name);
  await remove.click();
  await modal.getByRole('button', { name: 'Remove collection' }).click();
  await expect(remove).toHaveCount(0);
});
