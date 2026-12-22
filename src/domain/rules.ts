/**
 * The fixed rules of a round. Players choose only the number of decks and the
 * speed, so every other number lives here and scores stay comparable.
 * @module
 */

export const DECK_OPTIONS = [1, 2, 3] as const;
export type DeckCount = (typeof DECK_OPTIONS)[number];

export const SPEED_OPTIONS = ['slow', 'normal', 'fast'] as const;
export type Speed = (typeof SPEED_OPTIONS)[number];

export interface RoundConfig {
  readonly decks: DeckCount;
  readonly speed: Speed;
}

export const DEFAULT_ROUND_CONFIG: RoundConfig = { decks: 1, speed: 'normal' };

/** How long each card stays on screen. */
export const CARD_DISPLAY_MS: Readonly<Record<Speed, number>> = {
  slow: 2500,
  normal: 1500,
  fast: 800,
};

/** Blank pause between two cards, so repeated cards still look like new ones. */
export const CARD_GAP_MS = 250;

/** Time to answer. No answer counts as wrong. */
export const ANSWER_TIME_MS = 5000;

/** How long the right or wrong banner stays before the deal continues. */
export const FEEDBACK_MS = { correct: 600, wrong: 1200 } as const;

export interface QuestionSchedule {
  /** The first question comes after this many cards. Earlier, almost every answer would be 0. */
  readonly firstAfter: number;
  /** Cards between questions, picked at random so players can't tell when to pay attention. */
  readonly minGap: number;
  readonly maxGap: number;
  /** Never ask about the cards dealt this recently. Remembering those tests nothing. */
  readonly skipRecent: number;
}

export const QUESTION_SCHEDULE: QuestionSchedule = {
  firstAfter: 8,
  minGap: 3,
  maxGap: 5,
  skipRecent: 2,
};

/** How far apart the counts of each right answer may drift. Keeps answers spread evenly. */
export const ANSWER_BALANCE_TOLERANCE = 1;

export function isDeckCount(value: unknown): value is DeckCount {
  return DECK_OPTIONS.includes(value as DeckCount);
}

export function isSpeed(value: unknown): value is Speed {
  return SPEED_OPTIONS.includes(value as Speed);
}
