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

export type Speed = 'Very slow' | 'Slow' | 'Normal' | 'Fast' | 'Very fast';
export type QuestionTypes = 'Counts' | 'Mixed';

/** The headings each kind of question opens with. */
export const PROMPTS = {
  count: 'How many times has this card been played?',
  most: 'Which of these cards has been played the most?',
  unplayed: "Which of these cards hasn't been played yet?",
} as const;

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

/** Sets decks, speed and question types in Settings, then returns to Home. */
export async function chooseRound(
  page: Page,
  decks: 1 | 2 | 3 | 4,
  speed: Speed,
  questions: QuestionTypes = 'Counts',
): Promise<void> {
  await page.getByRole('button', { name: 'Change round rules' }).click();
  await page
    .getByRole('group', { name: 'Decks' })
    .getByRole('radio', { name: String(decks), exact: true })
    .check();
  await page
    .getByRole('group', { name: /^Speed/ })
    // Segments show seconds; their names start with the speed, as in "Fast, 0.8 s per card".
    .getByRole('radio', { name: new RegExp(`^${speed},`, 'u') })
    .check();
  await page
    .getByRole('group', { name: /^Question types/ })
    .getByRole('radio', { name: questions })
    .check();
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

export function playedLabel(count: number): string {
  return count === 1 ? 'Played 1 time' : `Played ${count} times`;
}

/** The names of the four cards a which-card question offers, left to right. */
export async function offeredCards(page: Page): Promise<string[]> {
  const cards = page.locator('.answers--cards [role="img"]');
  const all = await cards.all();
  return Promise.all(all.map(async (card) => (await card.getAttribute('aria-label')) ?? ''));
}

export interface RoundPlayed {
  readonly questions: number;
  /** Which-card questions among them. */
  readonly whichCard: number;
}

export interface PlayOptions {
  /** Return false to answer this question wrong on purpose. */
  readonly answerRight?: (questionNumber: number) => boolean;
  readonly decks?: number;
  /** How long the player thinks before answering. */
  readonly thinkMs?: number;
}

/** How many times each card, by name, has been seen dealt. */
export type Seen = ReadonlyMap<string, number>;

/** Remembers each card dealt, as a player watching the screen would. */
class Memory {
  #lastDealt = 0;
  readonly seen = new Map<string, number>();

  async look(page: Page): Promise<void> {
    const progress = page.getByRole('progressbar', { name: 'Round progress' });
    const dealt = Number(await progress.getAttribute('aria-valuenow'));
    const card = page.locator('.card-slot [role="img"]');
    if (dealt <= this.#lastDealt || (await card.count()) === 0) {
      return;
    }
    const name = (await card.getAttribute('aria-label')) ?? '';
    this.seen.set(name, (this.seen.get(name) ?? 0) + 1);
    this.#lastDealt = dealt;
  }
}

/** Which question is open, if any. */
async function openQuestion(page: Page): Promise<keyof typeof PROMPTS | null> {
  for (const kind of ['count', 'most', 'unplayed'] as const) {
    if (await page.getByRole('heading', { name: PROMPTS[kind] }).isVisible()) {
      return kind;
    }
  }
  return null;
}

/**
 * The name of the button that answers the open question from what was seen,
 * or of a wrong one: a count, or one of the four cards.
 */
export async function answerFromMemory(
  page: Page,
  kind: keyof typeof PROMPTS,
  seen: Seen,
  { isRight = true, decks = 1 }: { readonly isRight?: boolean; readonly decks?: number } = {},
): Promise<string> {
  if (kind === 'count') {
    const asked = await page
      .locator('.play__question-card [role="img"]')
      .getAttribute('aria-label');
    const truth = seen.get(asked ?? '') ?? 0;
    return playedLabel(isRight ? truth : (truth + 1) % (decks + 1));
  }
  const cards = await offeredCards(page);
  const counts = cards.map((name) => seen.get(name) ?? 0);
  const right = counts.indexOf(kind === 'most' ? Math.max(...counts) : 0);
  return cards[isRight ? right : (right + 1) % cards.length] ?? '';
}

async function answerAndContinue(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: /Continue now/ }).click();
}

/**
 * Moves the paused clock on, answering every other question right, until a
 * question of `kind` opens. Returns the cards seen so far.
 */
export async function dealUntil(page: Page, kind: keyof typeof PROMPTS): Promise<Seen> {
  const memory = new Memory();
  for (let step = 0; step < 2000; step += 1) {
    const open = await openQuestion(page);
    if (open === kind) {
      return memory.seen;
    }
    if (open === null) {
      await memory.look(page);
      await page.clock.runFor(200);
    } else {
      await answerAndContinue(page, await answerFromMemory(page, open, memory.seen));
    }
  }
  throw new Error(`No "${kind}" question came up`);
}

/**
 * Plays like a player: remembers each dealt card from the screen and answers
 * every question from memory. Returns how many questions were asked.
 */
export async function playRound(page: Page, options: PlayOptions = {}): Promise<RoundPlayed> {
  const { answerRight = () => true, decks = 1, thinkMs = 0 } = options;
  const memory = new Memory();
  const results = page.getByRole('heading', { name: 'Results' });
  let questions = 0;
  let whichCard = 0;

  for (let step = 0; step < 10_000; step += 1) {
    if (await results.isVisible()) {
      return { questions, whichCard };
    }
    const kind = await openQuestion(page);
    if (kind === null) {
      await memory.look(page);
      await page.clock.runFor(200);
      continue;
    }
    questions += 1;
    whichCard += kind === 'count' ? 0 : 1;
    const isRight = answerRight(questions);
    const name = await answerFromMemory(page, kind, memory.seen, { isRight, decks });
    await page.clock.runFor(thinkMs);
    await answerAndContinue(page, name);
  }
  throw new Error('The round did not finish');
}
