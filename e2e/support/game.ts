import { expect, type Page } from '@playwright/test';

import {
  ANSWER_TIME_MS,
  CARD_DISPLAY_MS,
  CARD_GAP_MS,
  DEFAULT_ROUND_CONFIG,
  SHUFFLE_MS,
} from '../../src/domain/rules.ts';

/** Timings of a Normal-speed round, taken from the game rules. */
export const TIMING = {
  shuffle: SHUFFLE_MS,
  display: CARD_DISPLAY_MS.normal,
  gap: CARD_GAP_MS,
  answer: ANSWER_TIME_MS,
  /** From the first card until the first question opens. */
  firstQuestion:
    DEFAULT_ROUND_CONFIG.firstQuestion * CARD_DISPLAY_MS.normal +
    (DEFAULT_ROUND_CONFIG.firstQuestion - 1) * CARD_GAP_MS,
} as const;

export type Speed = 'Slow' | 'Normal' | 'Fast';

const START = new Date('2026-01-01T09:00:00Z').getTime();
/** Enough fake time for Preact's after-paint effects to run, far less than any game timer. */
const SETTLE_MS = 50;
const pagesWithClock = new WeakSet<Page>();

export interface OpenOptions {
  /**
   * Pause a fake clock, so time moves only when the test calls `page.clock.runFor`.
   * A whole round then takes seconds, and a slow browser can't skip ahead.
   */
  readonly clock?: boolean;
}

export async function openHome(page: Page, { clock = false }: OpenOptions = {}): Promise<void> {
  if (clock) {
    await page.clock.install({ time: START });
    pagesWithClock.add(page);
  }
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Remember every card played.' })).toBeVisible();
  if (clock) {
    await page.clock.pauseAt(START + 60_000);
  }
}

/** Sets decks and speed in Settings, then returns to Home. */
export async function chooseRound(page: Page, decks: 1 | 2 | 3 | 4, speed: Speed): Promise<void> {
  await page.getByRole('button', { name: 'Change round rules' }).click();
  await page
    .getByRole('group', { name: 'Decks' })
    .getByRole('radio', { name: String(decks), exact: true })
    .check();
  await page.getByRole('radio', { name: speed }).check();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible();
}

/** Starts a round and waits through the shuffle, until the first card is on screen. */
export async function startRound(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start round' }).click();
  await expect(page.getByRole('button', { name: 'End round' })).toBeVisible();
  if (pagesWithClock.has(page)) {
    // Let the screen's effects attach, then finish the shuffle.
    await page.clock.runFor(SETTLE_MS + SHUFFLE_MS);
  }
  await expect(page.getByRole('banner')).toContainText('Card 1 of');
}

function playedLabel(count: number): string {
  return count === 1 ? 'Played 1 time' : `Played ${count} times`;
}

export interface PlayOptions {
  /** Return false to answer this question wrong on purpose. */
  readonly answerRight?: (questionNumber: number) => boolean;
  readonly decks?: number;
  /** How long the player thinks before answering. */
  readonly thinkMs?: number;
}

/**
 * Plays like a player: remembers each dealt card from the screen and answers
 * every question from memory. Returns how many questions were asked.
 */
export async function playRound(page: Page, options: PlayOptions = {}): Promise<number> {
  const { answerRight = () => true, decks = 1, thinkMs = 0 } = options;
  const seen = new Map<string, number>();
  const progress = page.getByRole('progressbar', { name: 'Round progress' });
  const prompt = page.getByRole('heading', { name: 'How many times has this card been played?' });
  const results = page.getByRole('heading', { name: 'Results' });
  let lastDealt = 0;
  let questions = 0;

  for (let step = 0; step < 10_000; step += 1) {
    if (await results.isVisible()) {
      return questions;
    }
    if (await prompt.isVisible()) {
      const asked = await page
        .locator('.play__question-card [role="img"]')
        .getAttribute('aria-label');
      const truth = seen.get(asked ?? '') ?? 0;
      questions += 1;
      const given = answerRight(questions) ? truth : (truth + 1) % (decks + 1);
      await page.clock.runFor(thinkMs);
      await page.getByRole('button', { name: playedLabel(given) }).click();
      await page.getByRole('button', { name: /Continue now/ }).click();
      continue;
    }
    const dealt = Number(await progress.getAttribute('aria-valuenow'));
    const card = page.locator('.card-slot [role="img"]');
    if (dealt > lastDealt && (await card.count()) > 0) {
      const name = (await card.getAttribute('aria-label')) ?? '';
      seen.set(name, (seen.get(name) ?? 0) + 1);
      lastDealt = dealt;
    }
    await page.clock.runFor(200);
  }
  throw new Error('The round did not finish');
}
