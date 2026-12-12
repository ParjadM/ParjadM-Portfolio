import { expect, test } from '@playwright/test';

async function boot(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('/os');
  await page.getByTestId('consent-reject-all').click();
  await expect(page.locator('.os-clock time')).toHaveText(/\d{2}:\d{2}/);
  await expect(page.locator('.os-boot')).toBeHidden();
  await expect.poll(() => page.locator('.os-orbit img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
}

test.describe('ParjadOS', () => {
  test('desktop terminal runs commands and Ctrl+K launches a restorable app', async ({ page }) => {
    await boot(page, 1366, 768);
    const terminal = page.locator('[data-os-window="terminal"]');
    await terminal.locator('input').fill('ls Documents');
    await terminal.locator('input').press('Enter');
    await expect(terminal).toContainText('Welcome.txt');

    await page.keyboard.press('Control+k');
    const search = page.locator('dialog.os-launcher input[type="search"]');
    await expect(search).toBeFocused();
    await search.fill('calc');
    await expect(page.locator('.os-app-grid button')).toHaveText(['Calculator']);
    await search.press('Enter');
    await expect(search).toBeHidden();

    const calculator = page.locator('[data-os-window="calculator"]');
    for (const name of ['4', '2']) {
      await calculator.getByRole('button', { name, exact: true }).click();
    }
    await calculator.getByRole('button', { name: 'Minimize Calculator' }).click();
    await expect(calculator).toBeHidden();
    await page.locator('.os-running').getByRole('button', { name: 'Calculator' }).click();
    await expect(calculator.getByText('42', { exact: true })).toBeVisible();
    await calculator.getByRole('button', { name: 'Close Calculator' }).click();
    await expect(calculator).toHaveCount(0);
  });

  test('expanding, snapping and rotating keep the same Terminal session', async ({ page }) => {
    await boot(page, 1280, 720);
    const terminal = page.locator('[data-os-window="terminal"]');
    await terminal.locator('input').fill('ls Documents');
    await terminal.getByRole('button', { name: 'Maximize Terminal' }).click();
    await expect(terminal.locator('input')).toHaveValue('ls Documents');
    await terminal.getByRole('button', { name: 'Snap Terminal left' }).click();
    await expect.poll(async () => (await terminal.boundingBox()).width).toBe(640);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => (await terminal.boundingBox()).width).toBe(390);
    await terminal.locator('input').press('Enter');
    await expect(terminal).toContainText('Welcome.txt');
    await terminal.getByRole('button', { name: 'Close Terminal' }).click();
    await expect(page.locator('.os-clock time')).toBeVisible();
  });

  test('French phone keeps the consent controls clear of the dock and opens the calendar', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/fr/os');
    const banner = page.getByTestId('consent-banner');
    await expect(banner).toBeVisible();
    const dock = page.locator('.os-dock');
    await expect(dock).toBeVisible();
    const box = await banner.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual((await dock.boundingBox()).y);
    await page.getByTestId('consent-reject-all').click();
    await page.locator('.os-clock').click();
    const calendar = page.getByRole('dialog', { name: 'Calendrier' });
    await expect(calendar.locator('[aria-current="date"]')).toHaveCount(1);
    await calendar.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.locator('.os-pins [data-pin="browser"]')).toHaveText('Navigateur');
  });

  test.describe('touch layouts', () => {
    test.use({ hasTouch: true });

    for (const [device, width, height] of [['tablet', 820, 1050], ['phone', 390, 844]]) {
      test(`${device} exposes all apps and launches Terminal from its shortcut`, async ({ page }) => {
        await boot(page, width, height);
        const terminal = page.locator('[data-os-window="terminal"]');
        await expect(terminal).toBeHidden();
        await expect(page.locator(device === 'phone' ? '.os-pins [data-pin="assistant"]' : '.os-assistant-open')).toBeInViewport();

        await page.locator('.os-dock .os-apps-button').tap();
        const apps = page.locator('.os-app-grid button');
        await expect(apps).toHaveCount(20);
        await apps.last().scrollIntoViewIfNeeded();
        await expect(apps.last()).toBeInViewport();
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.os-launcher')).toBeHidden();

        await page.locator('.os-dock .os-search-button').tap();
        await expect(page.locator('dialog.os-launcher input[type="search"]')).toBeFocused();
        await page.keyboard.press('Escape');
        await page.locator('.os-pins [data-pin="terminal"]').tap();
        await expect(terminal.locator('input')).toBeVisible();
      });
    }

    test('landscape shortcuts, clock and dock fit without overlapping', async ({ page }) => {
      await boot(page, 844, 390);
      for (const viewport of [{ width: 844, height: 390 }, { width: 568, height: 320 }]) {
        await page.setViewportSize(viewport);
        const items = page.locator('.os-clock, .os-pins [data-pin]:visible, .os-assistant-widget:visible, .os-dock');
        await expect(page.locator('.os-pins [data-pin="terminal"]')).toBeInViewport();
        await expect.poll(() => items.evaluateAll(elements => {
          const boxes = elements.map(element => element.getBoundingClientRect());
          return boxes.every((a, i) =>
            a.left >= 0 && a.top >= 0 && a.right <= innerWidth && a.bottom <= innerHeight &&
            boxes.slice(i + 1).every(b =>
              a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
        }), { message: `Home controls fit at ${viewport.width} × ${viewport.height}` }).toBe(true);
      }
    });
  });
});
