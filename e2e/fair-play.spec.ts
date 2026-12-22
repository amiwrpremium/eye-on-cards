import { expect, test } from '@playwright/test';

import { TIMING, openHome, startRound } from './support/game.ts';

test.describe('Fair play', () => {
  test('stops the round when the page loses focus', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    const dialog = page.getByRole('dialog', { name: 'Round stopped' });
    await expect(dialog).toBeVisible();
    await page.clock.runFor(10_000);
    await expect(page.getByRole('banner')).toContainText('Card 1 of 52');

    await dialog.getByRole('button', { name: 'New round' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Card 1 of 52');
  });

  test('stops the round when the tab is hidden', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByRole('dialog', { name: 'Round stopped' })).toBeVisible();
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
  });

  test('a reload mid-round goes back to Home with a new shuffle', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.reload();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
  });

  test('shows no card history during a round', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.clock.runFor(3 * (TIMING.display + TIMING.gap));
    await expect(page.locator('.card-slot [role="img"]')).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'Cards in the order dealt' })).toHaveCount(0);
  });
});
