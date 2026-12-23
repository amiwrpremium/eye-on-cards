import { expect, test } from '@playwright/test';

import { TIMING, chooseRound, openHome, playRound, startRound } from './support/game.ts';

test.describe('A round', () => {
  test('deals cards one at a time', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await expect(page.getByRole('banner')).toContainText('Card 1 of 52');
    await expect(page.locator('.card-slot [role="img"]')).toHaveCount(1);
    await page.clock.runFor(TIMING.display);
    await expect(page.locator('.card-slot [role="img"]')).toHaveCount(0);
    await page.clock.runFor(TIMING.gap);
    await expect(page.getByRole('banner')).toContainText('Card 2 of 52');
  });

  test('asks the first question after eight cards and times out after five seconds', async ({
    page,
  }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.clock.runFor(TIMING.firstQuestion);
    await expect(
      page.getByRole('heading', { name: 'How many times has this card been played?' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /^Played/ })).toHaveCount(5);
    await page.clock.runFor(TIMING.answer);
    await expect(page.getByRole('status')).toContainText('Time ran out.');
  });

  test('scores a perfect round and saves the best score', async ({ page }) => {
    // A whole round is a few hundred clock steps; slower engines need the extra time.
    test.slow();
    await openHome(page, { clock: true });
    await chooseRound(page, 1, 'Fast');
    await startRound(page);
    const questions = await playRound(page);
    await expect(page.getByRole('heading', { name: 'Results' })).toBeFocused();
    await expect(page.getByText(`${questions} of ${questions} correct`)).toBeVisible();
    await expect(page.getByText('New best!')).toBeVisible();
    await expect(page.getByText('No mistakes. Every answer was right.')).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Cards in the order dealt' }).getByRole('listitem'),
    ).toHaveCount(52 + questions);

    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.best-tile')).toContainText('100%');
  });

  test('lists mistakes with what was said', async ({ page }) => {
    // A whole round is a few hundred clock steps; slower engines need the extra time.
    test.slow();
    await openHome(page, { clock: true });
    await chooseRound(page, 2, 'Fast');
    await startRound(page);
    const questions = await playRound(page, { decks: 2, answerRight: (number) => number !== 1 });
    await expect(page.getByText(`${questions - 1} of ${questions} correct`)).toBeVisible();
    const mistakes = page.getByRole('region', { name: 'Mistakes' }).getByRole('listitem');
    await expect(mistakes).toHaveCount(1);
    await expect(mistakes).toContainText(/You said \d/);
  });

  test('plays again from the results', async ({ page }) => {
    // A whole round is a few hundred clock steps; slower engines need the extra time.
    test.slow();
    await openHome(page, { clock: true });
    await chooseRound(page, 1, 'Fast');
    await startRound(page);
    await playRound(page);
    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.getByRole('banner')).toContainText('Shuffling');
    await page.clock.runFor(TIMING.shuffle);
    await expect(page.getByRole('banner')).toContainText('Card 1 of 52');
  });
});
