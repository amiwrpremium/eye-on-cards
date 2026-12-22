import {
  DECK_OPTIONS,
  SPEED_OPTIONS,
  type DeckCount,
  type RoundConfig,
  type Speed,
} from './rules.ts';

/** Best scores are kept separately for each decks and speed combination. */
export type ScoreKey = `${DeckCount}-${Speed}`;
export type BestScores = Readonly<Partial<Record<ScoreKey, number>>>;

export const SCORE_KEYS: readonly ScoreKey[] = DECK_OPTIONS.flatMap((decks) =>
  SPEED_OPTIONS.map((speed): ScoreKey => `${decks}-${speed}`),
);

export function scoreKey(config: RoundConfig): ScoreKey {
  return `${config.decks}-${config.speed}`;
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

function isPercent(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100;
}

/** Reads saved scores, dropping anything that isn't a known key with a 0–100 value. */
export function parseBestScores(value: unknown): BestScores {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const scores: Partial<Record<ScoreKey, number>> = {};
  for (const key of SCORE_KEYS) {
    const score = record[key];
    if (isPercent(score)) {
      scores[key] = score;
    }
  }
  return scores;
}
