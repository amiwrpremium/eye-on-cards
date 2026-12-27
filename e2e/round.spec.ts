import { expect, test, type Locator } from '@playwright/test';

import {
  PROMPTS,
  TIMING,
  chooseRound,
  dealUntil,
  offeredCards,
  openHome,
  playRound,
  startRound,
} from './support/game.ts';

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox();
  if (found === null) {
    throw new Error('The element is not on screen');
  }
  return found;
}

/**
 * A whole round is a few hundred clock steps. WebKit on a slow runner has
 * taken 90 seconds for one, so give it twice that.
 */
const WHOLE_ROUND_MS = 180_000;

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
    // One deck: 0 or 1.
    await expect(page.getByRole('button', { name: /^Played/ })).toHaveCount(2);
    await page.clock.runFor(TIMING.answer);
    await expect(page.getByRole('status')).toContainText('Time ran out.');
  });

  test('asks the first question as early as the slider says', async ({ page }) => {
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('slider', { name: 'Cards before the first question' }).press('Home');
    await page.getByRole('button', { name: 'Back' }).click();
    await startRound(page);
    // Three cards at the normal speed, with a blank between each.
    await page.clock.runFor(3 * TIMING.display + 2 * TIMING.gap);
    await expect(
      page.getByRole('heading', { name: 'How many times has this card been played?' }),
    ).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Card 3 of 52');
  });

  test('gives exactly the answer time set in Settings', async ({ page }) => {
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: '3 s to answer' }).check();
    await page.getByRole('button', { name: 'Back' }).click();
    await startRound(page);
    await page.clock.runFor(TIMING.firstQuestion);
    await expect(page.getByText('No answer in 3 seconds counts as wrong.')).toBeVisible();
    await page.clock.runFor(2900);
    await expect(page.getByRole('status')).not.toContainText('Time ran out.');
    await page.clock.runFor(100);
    await expect(page.getByRole('status')).toContainText('Time ran out.');
  });

  test('deals only the shoe depth set in Settings', async ({ page }) => {
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: '50%' }).check();
    await page.getByRole('button', { name: 'Back' }).click();
    await startRound(page);
    await expect(page.getByRole('banner')).toContainText('Card 1 of 26');
    await expect(page.getByText('1 deck, 50% dealt · Normal')).toBeVisible();
  });

  test('offers 0 to 8 on two rows with eight decks', async ({ page }) => {
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('slider', { name: 'Number of decks' }).press('End');
    await page.getByRole('button', { name: 'Back' }).click();
    await startRound(page);
    await expect(page.getByRole('banner')).toContainText('Card 1 of 416');
    await page.clock.runFor(TIMING.firstQuestion);
    const answers = page.getByRole('button', { name: /^Played/ });
    await expect(answers).toHaveCount(9);
    await expect(answers.last()).toHaveAccessibleName('Played 8 times');
    await expect(page.locator('.play__keys')).toContainText('Press 0–8 to answer');
    // Five on the first row and four under them, still big enough to tap.
    const zero = await box(answers.nth(0));
    const five = await box(answers.nth(5));
    expect(five.y).toBeGreaterThanOrEqual(zero.y + zero.height);
    expect(Math.abs(five.x - zero.x)).toBeLessThan(1);
    expect(zero.width).toBeGreaterThanOrEqual(48);
  });

  test('scores a perfect round and saves the best score', async ({ page }) => {
    test.setTimeout(WHOLE_ROUND_MS);
    await openHome(page, { clock: true });
    await chooseRound(page, 1, 'Fast');
    await startRound(page);
    const { questions } = await playRound(page);
    await expect(page.getByRole('heading', { name: 'Results' })).toBeFocused();
    await expect(page.getByText(`${questions} of ${questions} correct`)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Score' })).toContainText('Skill100%');
    // One deck: a blind tap is right half the time.
    await expect(page.getByText(/^Skill takes out luck/)).toContainText('about 50% right');
    await expect(page.getByText('New best!')).toBeVisible();
    await expect(page.getByText('No mistakes. Every answer was right.')).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Cards in the order dealt' }).getByRole('listitem'),
    ).toHaveCount(52 + questions);

    await page.getByRole('button', { name: 'How scores work' }).click();
    const help = page.getByRole('dialog', { name: 'How scores work' });
    await expect(help).toContainText('Your score with luck taken out.');
    // It opens at the top, on its title, rather than scrolled down to Got it.
    await expect(help.getByRole('heading', { name: 'How scores work' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();

    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.home-panel__best')).toContainText('100%');
  });

  test('lists mistakes with what was said', async ({ page }) => {
    test.setTimeout(WHOLE_ROUND_MS);
    await openHome(page, { clock: true });
    await chooseRound(page, 2, 'Fast');
    await startRound(page);
    const { questions } = await playRound(page, {
      decks: 2,
      answerRight: (number) => number !== 1,
    });
    await expect(page.getByText(`${questions - 1} of ${questions} correct`)).toBeVisible();
    const mistakes = page.getByRole('region', { name: 'Mistakes' }).getByRole('listitem');
    await expect(mistakes).toHaveCount(1);
    await expect(mistakes).toContainText(/You said \d/);
  });

  test('mixes in which-card questions and scores skill against their 1 in 4 chance', async ({
    page,
  }) => {
    test.setTimeout(WHOLE_ROUND_MS);
    await openHome(page, { clock: true });
    await chooseRound(page, 2, 'Fast', 'Mixed');
    await startRound(page);
    const { questions, whichCard } = await playRound(page, { decks: 2 });
    expect(whichCard).toBeGreaterThan(questions / 3);
    expect(whichCard).toBeLessThan(questions);
    await expect(page.getByText(`${questions} of ${questions} correct`)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Score' })).toContainText('Skill100%');
    // Two decks: counts offer 0 to 2. Half the questions at 1 in 3 and half at 1 in 4 is about 29%.
    await expect(page.getByText(/^Skill takes out luck/)).toContainText(
      /about (?:2[789]|30)% right/,
    );
    await expect(page.getByText('Wrong card')).toBeVisible();

    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.home-panel__best')).toContainText('100%');
    await chooseRound(page, 2, 'Fast', 'Counts');
    await expect(page.locator('.home-panel__best')).toContainText('—');
  });

  test('shows four cards to pick from and how often each was played', async ({ page }) => {
    await openHome(page, { clock: true });
    await chooseRound(page, 1, 'Normal', 'Mixed');
    await startRound(page);
    await dealUntil(page, 'most');
    await expect(page.getByRole('heading', { name: PROMPTS.most })).toBeVisible();
    const cards = await offeredCards(page);
    expect(cards).toHaveLength(4);
    await expect(page.locator('.play__question-card')).toHaveCount(0);
    const [first = ''] = cards;
    await page.getByRole('button', { name: first, exact: true }).click();
    await expect(page.locator('.banner')).toBeVisible();
    await expect(page.locator('.answers--cards .answer__count')).toHaveText(
      Array.from({ length: 4 }, () => /^Played \d times?$/),
    );
    await expect(page.locator('.answers--cards .answer--correct')).toHaveCount(1);
  });

  test('plays again from the results', async ({ page }) => {
    test.setTimeout(WHOLE_ROUND_MS);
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
