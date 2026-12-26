import { randomUUID } from 'node:crypto';
import { expect, test } from '../fixtures/phone';

test('phone prompt panels and comparison cards stay reachable after rotation', async ({
  authenticatedPage: page,
}) => {
  const post = (path: string, form: Record<string, string>) =>
    page.request.post(path, {
      form: { ...form, requestKey: randomUUID() },
      maxRedirects: 0,
    });
  const created = await post('/api/prompts/create', {
    name: `Phone comparison ${randomUUID()}`,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.split('/').at(-1);
  if (!id) throw new Error('Missing prompt ID');
  const revision = async () => {
    const response = await page.request.get(
      `/api/authoring/read?kind=prompt&id=${id}`,
    );
    expect(response.ok()).toBe(true);
    return (await response.json()).revision ?? '';
  };

  try {
    for (const message of ['Published text', 'Draft text']) {
      const save = await post('/api/authoring/save', {
        kind: 'prompt',
        id,
        expectedRevision: await revision(),
        patch: JSON.stringify({ systemMessage: message }),
      });
      expect(save.ok()).toBe(true);
      if (message === 'Published text') {
        const published = await post('/api/prompts/publish', {
          promptId: id,
          version: '1.0.0',
          expectedRevision: await revision(),
        });
        expect(published.ok()).toBe(true);
      }
    }

    await page.goto(path);
    await page.locator('#textarea-user-prompt').scrollIntoViewIfNeeded();
    await expect(
      page.getByRole('button', { name: 'Toggle sidebar', exact: true }).first(),
    ).toBeInViewport();
    const panel = page
      .locator('button[aria-expanded]')
      .filter({ hasText: /^Test$/ });
    await expect(panel).toHaveAttribute('aria-expanded', 'true');
    await panel.tap();
    await expect(panel).toHaveAttribute('aria-expanded', 'false');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-separator]')).toBeVisible();
    await expect(panel).toHaveAttribute('aria-expanded', 'false');
    await panel.tap();
    await expect(panel).toHaveAttribute('aria-expanded', 'true');
    await page.getByTestId('compare-versions-cta').tap();

    const cards = page.getByTestId('compare-version-card');
    await expect(cards).toHaveCount(2);
    for (const [width, height] of [
      [844, 390],
      [390, 844],
      [375, 667],
    ]) {
      await page.setViewportSize({ width, height });
      const input = page.getByTestId('compare-input-data');
      await input.scrollIntoViewIfNeeded();
      await expect(input).toBeInViewport();
      await expect
        .poll(() => input.evaluate((node) => node.clientWidth))
        .toBeGreaterThan(250);
      await expect
        .poll(() => cards.first().evaluate((node) => node.clientHeight))
        .toBeGreaterThan(300);
      const output = cards.first().locator('[data-cv-scroll="output"]');
      await output.scrollIntoViewIfNeeded();
      await expect(output).toBeInViewport();
      await expect
        .poll(() => output.evaluate((node) => node.clientHeight))
        .toBeGreaterThan(50);
      await page.getByTestId('compare-chip-draft').tap();
      await expect(cards).toHaveCount(1);
      await page.getByTestId('compare-chip-draft').tap();
      await expect(cards).toHaveCount(2);
    }
    await page.getByRole('link', { name: 'Back to editor' }).tap();
    await expect(page.locator('#textarea-system-prompt')).toHaveValue(
      'Draft text',
    );
  } finally {
    await post('/api/prompts/delete', {
      promptId: id,
      expectedRevision: await revision(),
    });
  }
});
