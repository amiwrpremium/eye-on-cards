import {
  DECK_OPTIONS,
  DEFAULT_ROUND_CONFIG,
  FIRST_QUESTION_OPTIONS,
  FREQUENCY_OPTIONS,
  SPEED_OPTIONS,
  type DeckCount,
  type FirstQuestion,
  type Frequency,
  type RoundConfig,
  type Speed,
} from './rules.ts';

/** Best scores are kept separately for every combination of round rules. */
export type ScoreKey = `${DeckCount}-${Speed}-${FirstQuestion}-${Frequency}`;
export type BestScores = Readonly<Partial<Record<ScoreKey, number>>>;

export const SCORE_KEYS: readonly ScoreKey[] = DECK_OPTIONS.flatMap((decks) =>
  SPEED_OPTIONS.flatMap((speed) =>
    FIRST_QUESTION_OPTIONS.flatMap((first) =>
      FREQUENCY_OPTIONS.map((frequency): ScoreKey => `${decks}-${speed}-${first}-${frequency}`),
    ),
  ),
);

export function scoreKey(config: RoundConfig): ScoreKey {
  return `${config.decks}-${config.speed}-${config.firstQuestion}-${config.frequency}`;
}

/** Version 1 kept scores per decks and speed only; those rounds used today's default rules. */
function migratedKey(key: string): string {
  const { firstQuestion, frequency } = DEFAULT_ROUND_CONFIG;
  return /^\d-[a-z]+$/.test(key) ? `${key}-${firstQuestion}-${frequency}` : key;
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
  const record = Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, score]) => [
      migratedKey(key),
      score,
    ]),
  );
  const scores: Partial<Record<ScoreKey, number>> = {};
  for (const key of SCORE_KEYS) {
    const score = record[key];
    if (isPercent(score)) {
      scores[key] = score;
    }
  }
  return scores;
}
