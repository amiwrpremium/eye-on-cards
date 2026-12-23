import { expect, test } from '@playwright/test';

import { chooseRound, openHome } from './support/game.ts';

test.describe('Home', () => {
  test('introduces the game', async ({ page }) => {
    await openHome(page);
    await expect(page).toHaveTitle('Eye on Cards');
    await expect(page.getByRole('button', { name: 'Start round' })).toBeEnabled();
    await expect(page.getByText('Best score')).toBeVisible();
  });

  test('sums up the round rules and remembers them after a reload', async ({ page }) => {
    await openHome(page);
    await chooseRound(page, 4, 'Fast');
    const rules = page.getByRole('region', { name: 'Round rules' });
    await expect(rules).toContainText('4 decks · Fast · 0.8 s per card');
    await page.reload();
    await expect(rules).toContainText('4 decks · Fast');
  });

  for (const [speed, summary] of [
    ['Very slow', '1 deck · Very slow · 4 s per card'],
    ['Very fast', '1 deck · Very fast · 0.5 s per card'],
  ] as const) {
    test(`offers the ${speed.toLowerCase()} speed`, async ({ page }) => {
      await openHome(page);
      await chooseRound(page, 1, speed);
      await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(summary);
    });
  }

  test('switches theme and keeps it without a flash after reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openHome(page);
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    // The inline script sets the theme before the app runs.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  });

  test('follows the system theme by default', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openHome(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('opens How to play and goes back', async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(page.getByRole('heading', { name: 'How to play' })).toBeFocused();
    await expect(page).toHaveTitle('How to play · Eye on Cards');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
  });

  test('goes back with the browser back button', async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/#\/settings$/);
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
  });
});
