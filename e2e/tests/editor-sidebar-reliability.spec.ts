import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/base';
import { withEditor } from '../fixtures/editor';
import { ROUTES } from '../helpers/test-data';

const viewport = { width: 863, height: 994 };

test.use({
  viewport,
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

const sidebar = (page: Page) => {
  const toggle = page
    .locator('header')
    .getByRole('button', { name: 'Toggle sidebar' });
  const desktop = page.locator('[data-slot="sidebar-container"]');
  const drawer = page.getByRole('dialog', { name: 'Sidebar' });
  const snippets = drawer.getByRole('link', { name: 'Snippets', exact: true });
  const expectClosedDrawer = async () => {
    await expect(desktop).toHaveCount(0);
    await expect(drawer).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  };
  const openDrawer = async () => {
    await toggle.click();
    await expect(drawer).toBeVisible();
    // Wait until the link is in place and actionable, including sheet animation.
    await snippets.click({ trial: true });
  };
  return { toggle, desktop, drawer, snippets, expectClosedDrawer, openDrawer };
};

for (const editor of ['prompt', 'composer', 'snippet', 'compare'] as const) {
  test(`${editor} sidebar overlays the editor and navigates at 863 × 994`, async ({
    authenticatedPage: page,
  }) => {
    await withEditor(page, editor, async () => {
      const { toggle, drawer, snippets, expectClosedDrawer, openDrawer } =
        sidebar(page);
      await expectClosedDrawer();
      if (editor !== 'compare')
        await expect(page.locator('#sidebar-right')).toBeVisible();
      if (editor === 'composer') {
        const toolbar = page.getByRole('toolbar', {
          name: 'Composer formatting',
        });
        for (const name of [
          'Heading',
          'List',
          'Text formatting',
          'Insert link',
        ]) {
          await expect(
            toolbar.getByRole('button', { name, exact: true }),
          ).toBeVisible();
        }
        await expect(
          toolbar.getByRole('button', { name: '', exact: true }),
        ).toHaveCount(0);
      }
      // A modal hides the background from the accessibility tree, but the
      // editor should keep its width throughout the interaction.
      const editorWidth = () =>
        page
          .locator('main[data-slot="sidebar-inset"]')
          .evaluate((node) => node.clientWidth);
      const width = await editorWidth();
      expect(width).toBeGreaterThan(viewport.width / 2);
      await openDrawer();
      expect(await editorWidth()).toBe(width);
      await page.keyboard.press('Escape');
      await expectClosedDrawer();

      // WebKit does not focus buttons after a pointer click. Start from an
      // explicit keyboard focus and check the drawer returns it on Escape.
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(drawer).toBeVisible();
      await expect
        .poll(() =>
          drawer.evaluate((node) => node.contains(document.activeElement)),
        )
        .toBe(true);
      await page.keyboard.press('Escape');
      await expectClosedDrawer();
      await expect(toggle).toBeFocused();

      await page.keyboard.press('Control+b');
      await expect(drawer).toBeVisible();
      await snippets.click();
      await expect(page).toHaveURL(ROUTES.snippets);
      await expect(drawer).toBeHidden();
    });
  });
}

test('prompt editor restores wide navigation and clears an open drawer across breakpoints', async ({
  authenticatedPage: page,
}) => {
  await withEditor(page, 'prompt', async () => {
    const { toggle, desktop, drawer, expectClosedDrawer, openDrawer } =
      sidebar(page);
    const resize = (width: number) =>
      page.setViewportSize({ ...viewport, width });
    const expectDesktop = async (open: boolean) => {
      await expect(desktop).toBeAttached();
      await expect(drawer).toBeHidden();
      await expect(toggle).toHaveAttribute('aria-expanded', String(open));
      const link = desktop.locator('a[href="/snippets"]');
      if (open) {
        await expect(link).toBeInViewport({ ratio: 0.95 });
        await link.click({ trial: true });
      } else {
        await expect(link).not.toBeInViewport();
        expect(await link.evaluate((node) => !!node.closest('[inert]'))).toBe(
          true,
        );
        await toggle.focus();
        await page.keyboard.press('Shift+Tab');
        expect(
          await desktop.evaluate((node) =>
            node.contains(document.activeElement),
          ),
        ).toBe(false);
      }
    };

    await expectClosedDrawer();
    await resize(1000);
    await expectDesktop(true);
    for (const wideOpen of [true, false]) {
      if (!wideOpen) {
        await toggle.click();
        await expectDesktop(false);
      }
      await resize(999);
      await expectClosedDrawer();
      await openDrawer();
      await resize(1000);
      await expectDesktop(wideOpen);
    }
    await resize(999);
    await expectClosedDrawer();

    // The editor stacks below 768px. Navigation uses a drawer on both sides.
    for (const width of [767, 768]) {
      await resize(width);
      const panel = page.locator('#sidebar-right');
      await expect(panel).toBeVisible();
      // Both panels stay mounted to preserve drafts during rotation.
      await expect
        .poll(() =>
          panel.evaluate((node) => {
            const main = document
              .getElementById('main-content')
              ?.getBoundingClientRect();
            const right = node.getBoundingClientRect();
            if (!main) return null;
            if (right.top >= main.bottom - 1) return 'stacked';
            if (right.left >= main.right - 1) return 'split';
            return 'overlapping';
          }),
        )
        .toBe(width === 767 ? 'stacked' : 'split');
      await expectClosedDrawer();
      await openDrawer();
      await page.keyboard.press('Escape');
      await expectClosedDrawer();
    }
  });
});
