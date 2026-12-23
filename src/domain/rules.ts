/**
 * The rules of a round. Players choose the decks, the speed, when the first
 * question comes, how often questions follow and which kinds are asked; every
 * other number is fixed here. Best scores are kept per combination, so they
 * stay comparable.
 * @module
 */

export const DECK_OPTIONS = [1, 2, 3, 4] as const;
export type DeckCount = (typeof DECK_OPTIONS)[number];

/**
 * Every question offers the same answers, whatever the number of decks, so
 * the buttons don't give the deck count away and a blind tap is right only
 * one time in five.
 */
export const ANSWER_CHOICES = [0, 1, 2, 3, 4] as const;

export const SPEED_OPTIONS = ['verySlow', 'slow', 'normal', 'fast', 'veryFast'] as const;
export type Speed = (typeof SPEED_OPTIONS)[number];

/** How many cards are dealt before the first question. Earlier, almost every answer is 0. */
export const FIRST_QUESTION_OPTIONS = [4, 8, 12, 16] as const;
export type FirstQuestion = (typeof FIRST_QUESTION_OPTIONS)[number];

/** How often questions come after the first one. */
export const FREQUENCY_OPTIONS = ['often', 'normal', 'rarely'] as const;
export type Frequency = (typeof FREQUENCY_OPTIONS)[number];

/** Cards between questions, picked at random in this range so players can't tell when to pay attention. */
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

export interface RoundConfig {
  readonly decks: DeckCount;
  readonly speed: Speed;
  readonly firstQuestion: FirstQuestion;
  readonly frequency: Frequency;
  readonly questionMix: QuestionMix;
}

export const DEFAULT_ROUND_CONFIG: RoundConfig = {
  decks: 1,
  speed: 'normal',
  firstQuestion: 8,
  frequency: 'normal',
  questionMix: 'counts',
};

/** How long each card stays on screen. */
export const CARD_DISPLAY_MS: Readonly<Record<Speed, number>> = {
  verySlow: 4000,
  slow: 2500,
  normal: 1500,
  fast: 800,
  veryFast: 500,
};

/** The shuffle shown before the first card, with its riffle sound. */
export const SHUFFLE_MS = 1600;

/** Blank pause between two cards, so repeated cards still look like new ones. */
export const CARD_GAP_MS = 250;

/** Time to answer. No answer counts as wrong. */
export const ANSWER_TIME_MS = 5000;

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
  const gap = QUESTION_GAPS[config.frequency];
  return { firstAfter: config.firstQuestion, minGap: gap.min, maxGap: gap.max };
}

export function isAnswerChoice(value: number): boolean {
  return ANSWER_CHOICES.includes(value as (typeof ANSWER_CHOICES)[number]);
}

export function isDeckCount(value: unknown): value is DeckCount {
  return DECK_OPTIONS.includes(value as DeckCount);
}

export function isSpeed(value: unknown): value is Speed {
  return SPEED_OPTIONS.includes(value as Speed);
}

export function isFirstQuestion(value: unknown): value is FirstQuestion {
  return FIRST_QUESTION_OPTIONS.includes(value as FirstQuestion);
}

export function isFrequency(value: unknown): value is Frequency {
  return FREQUENCY_OPTIONS.includes(value as Frequency);
}

export function isQuestionMix(value: unknown): value is QuestionMix {
  return QUESTION_MIX_OPTIONS.includes(value as QuestionMix);
}
