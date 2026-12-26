import { randomUUID } from 'node:crypto';
import { expect, test } from '../fixtures/base';

test.use({
  viewport: { width: 863, height: 994 },
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL ?? '').origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await use(page);
  },
});

test('a pending snippet edit survives switching between stacked and split panels and saves once', async ({
  authenticatedPage: page,
}) => {
  const created = await page.request.post('/api/snippets/create', {
    form: { name: `Resize ${randomUUID()}` },
    maxRedirects: 0,
  });
  expect(created.status()).toBe(302);
  const path = created.headers().location;
  const id = path.match(/^\/snippets\/([\w-]+)$/)?.[1];
  if (!id) throw new Error('Missing new snippet ID');
  try {
    // A room snapshot could otherwise restore text on reload even if the
    // database never received the edit.
    await page.routeWebSocket(`**/api/presence/${id}`, (socket) => {
      socket.send(JSON.stringify({ type: 'presence', users: [] }));
    });
    await page.clock.install();
    await page.goto(path, { waitUntil: 'networkidle' });
    const input = page.locator('#textarea-system-prompt-snippet');
    const versions = page.getByRole('button', {
      name: 'Versions',
      exact: true,
    });
    const text = `Before resize ${randomUUID()}`;
    const saves: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes(path)) {
        saves.push(request.postDataJSON().content);
      }
    });

    // Hold the autosave debounce while the real viewport crosses both breakpoints.
    await page.clock.pauseAt(new Date(Date.now() + 5000));
    await input.fill(text);
    for (const width of [767, 768, 999, 1000, 863]) {
      await page.setViewportSize({ width, height: 994 });
      await expect
        .poll(async () => {
          const box = await input.boundingBox();
          const panel = await versions.boundingBox();
          if (!box || !panel) return null;
          return panel.y >= box.y + box.height ? 'stacked' : 'split';
        })
        .toBe(width < 768 ? 'stacked' : 'split');
      await expect(input).toHaveValue(text);
    }
    expect(saves).toEqual([]);
    await page.clock.resume();
    await expect(page.getByText(/^Saved/).first()).toBeVisible();
    expect(saves).toEqual([text]);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(input).toHaveValue(text);
  } finally {
    await page.request.post('/api/snippets/delete', {
      form: { snippetId: id },
    });
  }
});
