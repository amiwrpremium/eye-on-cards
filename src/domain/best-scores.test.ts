import { describe, expect, test } from 'bun:test';

import { SCORE_KEYS, bestFor, parseBestScores, recordScore, scoreKey } from './best-scores.ts';
import { DEFAULT_ROUND_CONFIG, type RoundConfig } from './rules.ts';

const STANDARD: RoundConfig = DEFAULT_ROUND_CONFIG;
const HARD: RoundConfig = {
  decks: 4,
  speed: 'fast',
  firstQuestion: 16,
  frequency: 'often',
  questionMix: 'counts',
};

describe('scoreKey', () => {
  test('combines every round rule', () => {
    expect(scoreKey(HARD)).toBe('4-fast-16-often');
    expect(scoreKey(STANDARD)).toBe('1-normal-8-normal');
  });

  test('has a key for every combination', () => {
    expect(SCORE_KEYS).toHaveLength(4 * 3 * 4 * 3);
    expect(new Set(SCORE_KEYS).size).toBe(SCORE_KEYS.length);
  });
});

describe('recordScore', () => {
  test('saves the first score for a combination', () => {
    expect(recordScore({}, STANDARD, 70)).toEqual({
      scores: { '1-normal-8-normal': 70 },
      isNewBest: true,
      previousBest: null,
    });
  });

  test('replaces a lower best', () => {
    const update = recordScore({ '1-normal-8-normal': 70 }, STANDARD, 82);
    expect(update.scores).toEqual({ '1-normal-8-normal': 82 });
    expect(update.isNewBest).toBe(true);
    expect(update.previousBest).toBe(70);
  });

  test('keeps a higher or equal best', () => {
    const scores = { '1-normal-8-normal': 90 } as const;
    expect(recordScore(scores, STANDARD, 90)).toEqual({
      scores,
      isNewBest: false,
      previousBest: 90,
    });
  });

  test('keeps other combinations apart', () => {
    const update = recordScore({ '1-normal-8-normal': 90 }, HARD, 40);
    expect(update.scores).toEqual({ '1-normal-8-normal': 90, '4-fast-16-often': 40 });
    expect(bestFor(update.scores, { ...STANDARD, frequency: 'rarely' })).toBeNull();
  });
});

describe('parseBestScores', () => {
  test('keeps valid entries', () => {
    expect(parseBestScores({ '1-normal-8-normal': 84, '4-fast-16-often': 0 })).toEqual({
      '1-normal-8-normal': 84,
      '4-fast-16-often': 0,
    });
  });

  test('carries version 1 scores over to the default question rules', () => {
    expect(parseBestScores({ '2-fast': 75, '1-normal': 90 })).toEqual({
      '2-fast-8-normal': 75,
      '1-normal-8-normal': 90,
    });
  });

  test('drops unknown keys and bad values', () => {
    expect(
      parseBestScores({
        '5-normal-8-normal': 50,
        '1-turbo-8-normal': 50,
        '1-slow-6-normal': 50,
        '1-slow-8-never': 50,
        '1-slow-8-normal': 101,
        '1-fast-8-normal': -1,
        '2-normal-8-normal': '9',
        '3-fast-8-normal': 2.5,
      }),
    ).toEqual({});
  });

  test.each([[null], [undefined], [42], ['scores'], [[]]])('returns nothing for %p', (value) => {
    expect(parseBestScores(value)).toEqual({});
  });
});
