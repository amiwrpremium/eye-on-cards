import { expect, test } from '@playwright/test';

import { openHome } from './support/game.ts';

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeFocused();
  });

  test('sets when questions start and how often they come', async ({ page }) => {
    await page.getByRole('radio', { name: '16' }).check();
    await page.getByRole('radio', { name: 'Often' }).check();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      'First question after 16 cards, then every 2–3 cards',
    );
  });

  test('mixes in which-card questions and keeps the choice', async ({ page }) => {
    const types = page.getByRole('group', { name: /^Question types/ });
    await expect(types).toHaveAccessibleName('Question types · how many times');
    await types.getByRole('radio', { name: 'Mixed' }).check();
    await expect(types).toHaveAccessibleName(
      'Question types · how many times, or which of 4 cards',
    );
    await page.reload();
    await expect(types.getByRole('radio', { name: 'Mixed' })).toBeChecked();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      'Mixed questions, the first after 8 cards, then every 3–5 cards',
    );
  });

  test('changes the theme', async ({ page }) => {
    await page.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('radio', { name: 'Light' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('turns on four-color suits and keeps it', async ({ page }) => {
    await page.getByRole('switch', { name: /Four-color suits/ }).check();
    await expect(page.locator('html')).toHaveAttribute('data-four-color', '');
    await page.reload();
    await expect(page.getByRole('switch', { name: /Four-color suits/ })).toBeChecked();
  });

  test('turns sound and vibration off', async ({ page }) => {
    await page.getByRole('switch', { name: /Sound/ }).uncheck();
    await page.getByRole('switch', { name: /Vibrate/ }).uncheck();
    await page.reload();
    await expect(page.getByRole('switch', { name: /Sound/ })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: /Vibrate/ })).not.toBeChecked();
  });

  test('asks before resetting best scores', async ({ page }) => {
    await page.getByRole('button', { name: 'Reset best scores' }).click();
    const dialog = page.getByRole('dialog', { name: 'Reset best scores?' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Reset best scores' }).click();
    await dialog.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByText('Best scores cleared')).toBeVisible();
  });

  test('shows the version', async ({ page }) => {
    await expect(page.getByText(/^Version \d+\.\d+\.\d+ · Works offline$/)).toBeVisible();
  });
});
