import { describe, expect, test } from 'bun:test';

import { SCORE_KEYS, bestFor, parseBestScores, recordScore, scoreKey } from './best-scores.ts';
import { DEFAULT_ROUND_CONFIG, type RoundConfig } from './rules.ts';

const STANDARD: RoundConfig = DEFAULT_ROUND_CONFIG;
const HARD: RoundConfig = {
  decks: 4,
  speed: 'fast',
  firstQuestion: 16,
  frequency: 'often',
  questionMix: 'mixed',
};

describe('scoreKey', () => {
  test('combines every round rule', () => {
    expect(scoreKey(HARD)).toBe('4-fast-16-often-mixed');
    expect(scoreKey(STANDARD)).toBe('1-normal-8-normal-counts');
  });

  test('has a key for every combination', () => {
    expect(SCORE_KEYS).toHaveLength(4 * 5 * 4 * 3 * 2);
    expect(new Set(SCORE_KEYS).size).toBe(SCORE_KEYS.length);
  });
});

describe('recordScore', () => {
  test('saves the first score for a combination', () => {
    expect(recordScore({}, STANDARD, 70)).toEqual({
      scores: { '1-normal-8-normal-counts': 70 },
      isNewBest: true,
      previousBest: null,
    });
  });

  test('replaces a lower best', () => {
    const update = recordScore({ '1-normal-8-normal-counts': 70 }, STANDARD, 82);
    expect(update.scores).toEqual({ '1-normal-8-normal-counts': 82 });
    expect(update.isNewBest).toBe(true);
    expect(update.previousBest).toBe(70);
  });

  test('keeps a higher or equal best', () => {
    const scores = { '1-normal-8-normal-counts': 90 } as const;
    expect(recordScore(scores, STANDARD, 90)).toEqual({
      scores,
      isNewBest: false,
      previousBest: 90,
    });
  });

  test('keeps other combinations apart', () => {
    const update = recordScore({ '1-normal-8-normal-counts': 90 }, HARD, 40);
    expect(update.scores).toEqual({
      '1-normal-8-normal-counts': 90,
      '4-fast-16-often-mixed': 40,
    });
    expect(bestFor(update.scores, { ...STANDARD, frequency: 'rarely' })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, questionMix: 'mixed' })).toBeNull();
  });
});

describe('parseBestScores', () => {
  test('keeps valid entries', () => {
    expect(parseBestScores({ '1-normal-8-normal-counts': 84, '4-fast-16-often-mixed': 0 })).toEqual(
      {
        '1-normal-8-normal-counts': 84,
        '4-fast-16-often-mixed': 0,
      },
    );
  });

  test('keeps scores for the very slow and very fast speeds', () => {
    const scores = { '1-verySlow-8-normal-counts': 92, '3-veryFast-4-rarely-mixed': 41 };
    expect(parseBestScores(scores)).toEqual(scores);
  });

  test('carries version 1 scores over to the default question timing and counts only', () => {
    expect(parseBestScores({ '2-fast': 75, '1-normal': 90 })).toEqual({
      '2-fast-8-normal-counts': 75,
      '1-normal-8-normal-counts': 90,
    });
  });

  test('carries version 2 scores over to counts only', () => {
    expect(parseBestScores({ '2-fast-16-often': 75, '1-normal-8-normal': 90 })).toEqual({
      '2-fast-16-often-counts': 75,
      '1-normal-8-normal-counts': 90,
    });
  });

  test('drops unknown keys and bad values', () => {
    expect(
      parseBestScores({
        '5-normal-8-normal-counts': 50,
        '1-turbo-8-normal-counts': 50,
        '1-slow-6-normal-counts': 50,
        '1-slow-8-never-counts': 50,
        '1-slow-8-normal-which': 50,
        '1-slow-8-normal-counts': 101,
        '1-fast-8-normal-counts': -1,
        '2-normal-8-normal-counts': '9',
        '3-fast-8-normal-counts': 2.5,
      }),
    ).toEqual({});
  });

  test.each([[null], [undefined], [42], ['scores'], [[]]])('returns nothing for %p', (value) => {
    expect(parseBestScores(value)).toEqual({});
  });
});
