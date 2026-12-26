/**
 * The rules of a round. Players choose the decks, how much of the shoe is
 * dealt, how long each card shows, how long they have to answer, when the
 * first question comes, how many cards pass between questions and which kinds
 * are asked; every other number is fixed here. Best scores are kept for each
 * exact combination, so they stay comparable.
 * @module
 */

import { CARDS_PER_DECK } from './cards.ts';

/** A setting a slider can set to any whole number from `min` to `max`, in steps of `step`. */
export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

/** How many 52-card decks are shuffled together. Eight make a full casino shoe. */
export const DECK_RANGE: Range = { min: 1, max: 8, step: 1 };

/** Deck counts offered as buttons beside the slider. */
export const DECK_OPTIONS = [1, 2, 3, 4] as const;

/**
 * How much of the shoe is dealt, in percent. A casino reshuffles before the
 * end, so the end of the shoe isn't a cue; neither is it here below 100.
 */
export const DEPTH_RANGE: Range = { min: 25, max: 100, step: 5 };

/** Shoe depths offered as buttons beside the slider. */
export const DEPTH_OPTIONS = [50, 75, 100] as const;

/** How long each card stays on screen, in milliseconds. */
export const CARD_MS_RANGE: Range = { min: 300, max: 10_000, step: 100 };

/**
 * Named card times, offered as buttons beside the slider. Like every other
 * setting they run from the smallest value to the largest: shortest time first.
 */
export const SPEED_OPTIONS = ['veryFast', 'fast', 'normal', 'slow', 'verySlow'] as const;
export type Speed = (typeof SPEED_OPTIONS)[number];

/**
 * How many cards are dealt before the first question. Much earlier, almost
 * every answer is 0; and the last 2 cards are never asked about, so fewer than
 * 3 would leave nothing played to ask about.
 */
export const FIRST_QUESTION_RANGE: Range = { min: 3, max: 30, step: 1 };

/** First-question counts offered as buttons beside the slider. */
export const FIRST_QUESTION_OPTIONS = [4, 8, 12, 16] as const;

/** Time to answer a question, in milliseconds. No answer in time counts as wrong. */
export const ANSWER_MS_RANGE: Range = { min: 2000, max: 15_000, step: 500 };

/** Answer times offered as buttons beside the slider. */
export const ANSWER_MS_OPTIONS = [3000, 5000, 8000] as const;

/**
 * Cards between one question and the next, picked at random from the
 * round's fewest to most, so players can't tell when to pay attention.
 */
export const QUESTION_GAP_RANGE: Range = { min: 1, max: 10, step: 1 };

/** Named gaps between questions, offered as buttons beside the slider. */
export const FREQUENCY_OPTIONS = ['often', 'normal', 'rarely'] as const;
export type Frequency = (typeof FREQUENCY_OPTIONS)[number];

export const QUESTION_GAPS: Readonly<
  Record<Frequency, { readonly min: number; readonly max: number }>
> = {
  often: { min: 2, max: 3 },
  normal: { min: 3, max: 5 },
  rarely: { min: 5, max: 8 },
};

/**
 * Which questions a round asks: only "how many times has this card been
 * played?", or those mixed with "which of these four cards …?".
 */
export const QUESTION_MIX_OPTIONS = ['counts', 'mixed'] as const;
export type QuestionMix = (typeof QUESTION_MIX_OPTIONS)[number];

/** Cards offered by a which-card question. A blind tap is right one time in four. */
export const WHICH_CARD_CHOICES = 4;

/** How long each card stays on screen at each named speed. */
export const CARD_DISPLAY_MS: Readonly<Record<Speed, number>> = {
  veryFast: 500,
  fast: 800,
  normal: 1500,
  slow: 2500,
  verySlow: 4000,
};

export interface RoundConfig {
  /** How many decks are shuffled together, from `DECK_RANGE`. */
  readonly decks: number;
  /** How much of the shoe is dealt, in percent, from `DEPTH_RANGE`. */
  readonly depth: number;
  /** How long each card stays on screen, in milliseconds. */
  readonly cardMs: number;
  /** Time to answer each question, in milliseconds, from `ANSWER_MS_RANGE`. */
  readonly answerMs: number;
  /** Cards dealt before the first question. */
  readonly firstQuestion: number;
  /** The fewest and the most cards between two questions. */
  readonly minGap: number;
  readonly maxGap: number;
  readonly questionMix: QuestionMix;
}

export const DEFAULT_ROUND_CONFIG: RoundConfig = {
  decks: 1,
  depth: 100,
  cardMs: CARD_DISPLAY_MS.normal,
  answerMs: 5000,
  firstQuestion: 8,
  minGap: QUESTION_GAPS.normal.min,
  maxGap: QUESTION_GAPS.normal.max,
  questionMix: 'counts',
};

/** The shuffle shown before the first card, with its riffle sound. */
export const SHUFFLE_MS = 1600;

/** Blank pause between two cards, so repeated cards still look like new ones. */
export const CARD_GAP_MS = 250;

/** How long the right or wrong banner stays before the deal continues. */
export const FEEDBACK_MS = { correct: 600, wrong: 1200 } as const;

/** Never ask about the cards dealt this recently. Remembering those tests nothing. */
export const RECENT_CARDS_SKIPPED = 2;

export interface QuestionSchedule {
  /** The first question comes after this many cards. */
  readonly firstAfter: number;
  readonly minGap: number;
  readonly maxGap: number;
}

export function questionSchedule(config: RoundConfig): QuestionSchedule {
  return { firstAfter: config.firstQuestion, minGap: config.minGap, maxGap: config.maxGap };
}

/** Cards in a shoe of this many decks. */
export function shoeSize(decks: number): number {
  return decks * CARDS_PER_DECK;
}

/** How many cards a round deals: its share of the shoe, to the nearest card. */
export function cardsDealt({ decks, depth }: Pick<RoundConfig, 'decks' | 'depth'>): number {
  return Math.round((shoeSize(decks) * depth) / 100);
}

/** Whether `value` is one of the values a setting's slider can take. */
export function isInRange(value: unknown, range: Range): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= range.min &&
    value <= range.max &&
    (value - range.min) % range.step === 0
  );
}

/** The named speed for this card time, or null for a time set with the slider. */
export function speedFor(cardMs: number): Speed | null {
  return SPEED_OPTIONS.find((speed) => CARD_DISPLAY_MS[speed] === cardMs) ?? null;
}

/** The named gap for these fewest and most cards between questions, or null for a custom one. */
export function frequencyFor(minGap: number, maxGap: number): Frequency | null {
  return (
    FREQUENCY_OPTIONS.find(
      (frequency) =>
        QUESTION_GAPS[frequency].min === minGap && QUESTION_GAPS[frequency].max === maxGap,
    ) ?? null
  );
}

/**
 * A count question offers 0 up to the number of decks, since a card can't be
 * played more times than there are decks. A blind tap is right one time in
 * decks + 1: one in two with one deck, one in nine with eight.
 */
export function isAnswerChoice(value: number, decks: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= decks;
}

export function isDeckCount(value: unknown): value is number {
  return isInRange(value, DECK_RANGE);
}

/** Every value a slider over `range` can take, from its smallest to its largest. */
function valuesIn(range: Range): readonly number[] {
  const count = (range.max - range.min) / range.step + 1;
  return Array.from({ length: count }, (_, index) => range.min + index * range.step);
}

/** Every deck count a round can have: 1 to 8. */
export const DECK_COUNTS: readonly number[] = valuesIn(DECK_RANGE);

export function isQuestionMix(value: unknown): value is QuestionMix {
  return QUESTION_MIX_OPTIONS.includes(value as QuestionMix);
}
