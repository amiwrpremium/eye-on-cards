import { expect, test } from '@playwright/test';

import { TIMING, openHome, startRound } from './support/game.ts';

test.describe('Keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'Phones have no keyboard shortcuts');

  test('answers with number keys and continues with Enter', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.clock.runFor(TIMING.firstQuestion);
    await expect(page.getByText(/Press 0–1 to answer/)).toBeVisible();
    await page.keyboard.press('0');
    await expect(page.locator('.banner')).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue now/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.banner')).toHaveCount(0);
  });

  test('ends the round with Escape', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
  });

  test('reaches Start round on Home with Tab', async ({ page }) => {
    await openHome(page, { clock: true });
    const names: string[] = [];
    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Tab');
      names.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('aria-label') ??
            document.activeElement?.textContent ??
            '',
        ),
      );
    }
    expect(names.join(' | ')).toContain('Start round');
  });
});
