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

  test('explains a setting behind its info button, until Escape or a press elsewhere', async ({
    page,
  }) => {
    const speedTip = page.getByText(/How long each card stays on screen/);
    await page.getByRole('button', { name: 'About Speed' }).click();
    await expect(speedTip).toBeVisible();
    await expect(page.getByRole('button', { name: 'About Speed' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(speedTip).toBeHidden();
    await expect(page.getByRole('button', { name: 'About Speed' })).toBeFocused();

    await page.getByRole('button', { name: 'About Theme' }).click();
    await expect(page.getByText(/System follows your device/)).toBeVisible();
    await page.getByRole('heading', { name: 'Settings' }).click();
    await expect(page.getByText(/System follows your device/)).toBeHidden();
  });

  test('sets any card time with the speed slider and keeps it', async ({ page }) => {
    const speed = page.getByRole('group', { name: /^Speed/ });
    // Times go up to the right, like every other slider: one step right of 1.5 s is 1.6 s.
    await speed.getByRole('slider', { name: 'Seconds per card' }).press('ArrowRight');
    await expect(speed).toHaveAccessibleName('Speed · 1.6 s per card');
    await expect(speed.getByRole('radio', { checked: true })).toHaveCount(0);
    await page.reload();
    await expect(speed).toHaveAccessibleName('Speed · 1.6 s per card');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      '1 deck · 1.6 s per card',
    );
    await expect(page.locator('.home-panel__best')).toContainText('—');
  });

  test('slows a card down to 10 s at the right end of the speed slider', async ({ page }) => {
    const speed = page.getByRole('group', { name: /^Speed/ });
    await speed.getByRole('slider', { name: 'Seconds per card' }).press('End');
    await expect(speed).toHaveAccessibleName('Speed · 10 s per card');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      '1 deck · 10 s per card',
    );
  });

  test('slides past the deck buttons, up to 8 decks, and keeps it', async ({ page }) => {
    const decks = page.getByRole('group', { name: /^Decks/ });
    await expect(decks).toHaveAccessibleName('Decks · 1 deck, 52 cards');
    await decks.getByRole('slider', { name: 'Number of decks' }).press('End');
    await expect(decks).toHaveAccessibleName('Decks · 8 decks, 416 cards');
    await expect(decks.getByRole('radio', { checked: true })).toHaveCount(0);
    await page.reload();
    await expect(decks).toHaveAccessibleName('Decks · 8 decks, 416 cards');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      '8 decks · Normal',
    );
  });

  test('deals part of the shoe with the depth slider and keeps it', async ({ page }) => {
    const depth = page.getByRole('group', { name: /^Shoe depth/ });
    await expect(depth).toHaveAccessibleName('Shoe depth · all 52 cards');
    // One step left of 100% is 95%: 49 of 52 cards.
    await depth.getByRole('slider', { name: 'Share of the shoe dealt' }).press('ArrowLeft');
    await expect(depth).toHaveAccessibleName('Shoe depth · 95%, 49 of 52 cards');
    await expect(depth.getByRole('radio', { checked: true })).toHaveCount(0);
    await depth.getByRole('radio', { name: '50%' }).check();
    await expect(depth).toHaveAccessibleName('Shoe depth · 50%, 26 of 52 cards');
    await page.reload();
    await expect(depth.getByRole('radio', { name: '50%' })).toBeChecked();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      '1 deck, 50% dealt · Normal',
    );
  });

  test('sets the answer time with buttons or the slider', async ({ page }) => {
    const time = page.getByRole('group', { name: /^Answer time/ });
    await expect(time).toHaveAccessibleName('Answer time · 5 s to answer');
    await time.getByRole('radio', { name: '8 s to answer' }).check();
    await expect(time).toHaveAccessibleName('Answer time · 8 s to answer');
    await time.getByRole('slider', { name: 'Seconds to answer' }).press('Home');
    await expect(time).toHaveAccessibleName('Answer time · 2 s to answer');
    await expect(time.getByRole('radio', { checked: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText('2 s to answer');
  });

  test('sets when questions start and how far apart they are with sliders', async ({ page }) => {
    const first = page.getByRole('group', { name: /^First question after/ });
    await first.getByRole('slider', { name: 'Cards before the first question' }).press('Home');
    await expect(first).toHaveAccessibleName('First question after · 3 cards');

    const questions = page.getByRole('group', { name: /^Questions ·/ });
    await questions.getByRole('slider', { name: 'Most cards between questions' }).press('End');
    await questions.getByRole('slider', { name: 'Fewest cards between questions' }).press('Home');
    await expect(questions).toHaveAccessibleName('Questions · every 1–10 cards');
    await expect(questions.getByRole('radio', { checked: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText(
      'First question after 3 cards, then every 1–10 cards',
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

  test('restores every setting to its default after asking', async ({ page }) => {
    await page.getByRole('radio', { name: 'Dark' }).check();
    await page.getByRole('radio', { name: '50%' }).check();
    await page.getByRole('radio', { name: '8 s to answer' }).check();
    await page.getByRole('button', { name: 'Restore default settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Restore default settings?' });
    await expect(dialog).toContainText('Best scores stay as they are.');
    await dialog.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Settings restored')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'System' })).toBeChecked();
    await expect(page.getByRole('group', { name: /^Shoe depth/ })).toHaveAccessibleName(
      'Shoe depth · all 52 cards',
    );
    await page.reload();
    await expect(page.getByRole('group', { name: /^Answer time/ })).toHaveAccessibleName(
      'Answer time · 5 s to answer',
    );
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
