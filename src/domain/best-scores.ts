import {
  ANSWER_MS_RANGE,
  CARD_MS_RANGE,
  DEPTH_RANGE,
  FIRST_QUESTION_RANGE,
  QUESTION_GAP_RANGE,
  isDeckCount,
  isInRange,
  isQuestionMix,
  type QuestionMix,
  type RoundConfig,
} from './rules.ts';

/**
 * Best scores are kept for every exact combination of round settings, slider
 * values included: decks, card time, first question, fewest and most cards
 * between questions, question types, answer time and shoe depth. Newer
 * settings go at the end, so a key saved before one of them still reads.
 */
export type ScoreKey =
  `${number}-${number}-${number}-${number}-${number}-${QuestionMix}-${number}-${number}`;
export type BestScores = Readonly<Partial<Record<ScoreKey, number>>>;

export function scoreKey(config: RoundConfig): ScoreKey {
  const { decks, cardMs, firstQuestion, minGap, maxGap, questionMix, answerMs, depth } = config;
  return `${decks}-${cardMs}-${firstQuestion}-${minGap}-${maxGap}-${questionMix}-${answerMs}-${depth}`;
}

/** Keys saved before answer time end at the question types; they were all 5 seconds. */
const BEFORE_ANSWER_TIME = '5000';

/** Keys saved before shoe depth end at the answer time; they all dealt the whole shoe. */
const BEFORE_DEPTH = '100';

/** The round settings a saved key stands for, or null if it isn't one `scoreKey` makes. */
function configFromKey(key: string): RoundConfig | null {
  const parts = /^(\d+)-(\d+)-(\d+)-(\d+)-(\d+)-([a-z]+)(?:-(\d+)(?:-(\d+))?)?$/.exec(key);
  if (parts === null) {
    return null;
  }
  const [decks, cardMs, firstQuestion, minGap, maxGap] = parts.slice(1, 6).map(Number);
  const questionMix = parts[6];
  const answerMs = Number(parts[7] ?? BEFORE_ANSWER_TIME);
  const depth = Number(parts[8] ?? BEFORE_DEPTH);
  if (
    !isDeckCount(decks) ||
    !isInRange(depth, DEPTH_RANGE) ||
    !isInRange(cardMs, CARD_MS_RANGE) ||
    !isInRange(answerMs, ANSWER_MS_RANGE) ||
    !isInRange(firstQuestion, FIRST_QUESTION_RANGE) ||
    !isInRange(minGap, QUESTION_GAP_RANGE) ||
    !isInRange(maxGap, QUESTION_GAP_RANGE) ||
    minGap > maxGap ||
    !isQuestionMix(questionMix)
  ) {
    return null;
  }
  return { decks, depth, cardMs, answerMs, firstQuestion, minGap, maxGap, questionMix };
}

export function bestFor(scores: BestScores, config: RoundConfig): number | null {
  return scores[scoreKey(config)] ?? null;
}

export interface ScoreUpdate {
  readonly scores: BestScores;
  readonly isNewBest: boolean;
  readonly previousBest: number | null;
}

/** Saves `percent` if it beats the best for this combination. */
export function recordScore(scores: BestScores, config: RoundConfig, percent: number): ScoreUpdate {
  const previousBest = bestFor(scores, config);
  const isNewBest = previousBest === null || percent > previousBest;
  return {
    scores: isNewBest ? { ...scores, [scoreKey(config)]: percent } : scores,
    isNewBest,
    previousBest,
  };
}

/** Every best score from both, keeping the higher where they name the same rules. */
export function mergeBestScores(current: BestScores, incoming: BestScores): BestScores {
  const merged: Partial<Record<ScoreKey, number>> = { ...current };
  for (const [key, score] of Object.entries(incoming) as [ScoreKey, number][]) {
    merged[key] = Math.max(merged[key] ?? 0, score);
  }
  return merged;
}

function isPercent(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100;
}

/**
 * Reads saved scores, dropping anything that isn't a valid key with a 0–100
 * value. Keys from before a newer setting come back in today's form.
 */
export function parseBestScores(value: unknown): BestScores {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const scores: Partial<Record<ScoreKey, number>> = {};
  for (const [key, score] of Object.entries(value as Record<string, unknown>)) {
    const config = configFromKey(key);
    if (config === null || !isPercent(score)) {
      continue;
    }
    // An old key and a new one can name the same rules: keep the higher.
    const current = scoreKey(config);
    scores[current] = Math.max(scores[current] ?? 0, score);
  }
  return scores;
}
