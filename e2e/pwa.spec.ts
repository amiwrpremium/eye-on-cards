import { devices, expect, test } from '@playwright/test';

test.describe('Installable, offline web app', () => {
  test('links a complete manifest with working icons', async ({ page, request }) => {
    await page.goto('./');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      './manifest.webmanifest',
    );
    const response = await request.get('manifest.webmanifest');
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as {
      name: string;
      display: string;
      start_url: string;
      icons: { src: string; purpose: string }[];
    };
    expect(manifest).toMatchObject({
      name: 'Eye on Cards',
      display: 'standalone',
      start_url: './',
    });
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const iconResponse = await request.get(icon.src);
      expect(iconResponse.ok(), icon.src).toBe(true);
    }
  });

  test('sets a strict content security policy and breaks no rules', async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().includes('Content Security Policy')) {
        violations.push(message.text());
      }
    });
    await page.goto('./');
    const policy = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content');
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    await page.getByRole('button', { name: 'Start round' }).click();
    await expect(page.getByRole('banner')).toContainText('Card 1');
    expect(violations).toEqual([]);
  });

  test('works offline once loaded', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Offline service worker checks run in Chromium');
    await page.goto('./');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // The first load is not controlled yet; reload so the worker serves the page.
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Remember every card played.' })).toBeVisible();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText(/Works offline/)).toBeVisible();
    await context.setOffline(false);
  });
});

test.describe('Installing on iPhone and iPad', () => {
  // Safari there has no install prompt, so Home shows the Share menu steps instead.
  test.use({ userAgent: devices['iPhone 15'].userAgent });

  test('shows the Share menu steps on Home until dismissed', async ({ page }) => {
    await page.goto('./');
    const card = page.getByRole('region', { name: 'Install Eye on Cards' });
    await expect(card).toContainText('Share, then Add to Home Screen.');
    await expect(card.getByRole('button', { name: 'Install' })).toHaveCount(0);

    await card.getByRole('button', { name: 'Not now' }).click();
    await expect(card).toBeHidden();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText('Share, then Add to Home Screen.')).toBeVisible();
  });
});
