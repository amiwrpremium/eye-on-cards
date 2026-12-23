import {
  DECK_OPTIONS,
  DEFAULT_ROUND_CONFIG,
  FIRST_QUESTION_OPTIONS,
  FREQUENCY_OPTIONS,
  QUESTION_MIX_OPTIONS,
  SPEED_OPTIONS,
  type DeckCount,
  type FirstQuestion,
  type Frequency,
  type QuestionMix,
  type RoundConfig,
  type Speed,
} from './rules.ts';

/** Best scores are kept separately for every combination of round rules. */
export type ScoreKey = `${DeckCount}-${Speed}-${FirstQuestion}-${Frequency}-${QuestionMix}`;
export type BestScores = Readonly<Partial<Record<ScoreKey, number>>>;

export const SCORE_KEYS: readonly ScoreKey[] = DECK_OPTIONS.flatMap((decks) =>
  SPEED_OPTIONS.flatMap((speed) =>
    FIRST_QUESTION_OPTIONS.flatMap((first) =>
      FREQUENCY_OPTIONS.flatMap((frequency) =>
        QUESTION_MIX_OPTIONS.map(
          (mix): ScoreKey => `${decks}-${speed}-${first}-${frequency}-${mix}`,
        ),
      ),
    ),
  ),
);

export function scoreKey(config: RoundConfig): ScoreKey {
  return `${config.decks}-${config.speed}-${config.firstQuestion}-${config.frequency}-${config.questionMix}`;
}

/** Before the question types rule, every round asked counts only. */
const LEGACY_QUESTION_MIX: QuestionMix = 'counts';

/**
 * Brings a saved key up to date. Version 1 kept scores per decks and speed
 * only; those rounds used today's default question timing. Version 2 added
 * the question timing; those rounds asked counts only.
 */
function migratedKey(key: string): string {
  const { firstQuestion, frequency } = DEFAULT_ROUND_CONFIG;
  const version2 = /^\d-[a-z]+$/.test(key) ? `${key}-${firstQuestion}-${frequency}` : key;
  return /^\d-[a-z]+-\d+-[a-z]+$/.test(version2) ? `${version2}-${LEGACY_QUESTION_MIX}` : version2;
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
