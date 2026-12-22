import { describe, expect, test } from 'bun:test';

import { SCORE_KEYS, bestFor, parseBestScores, recordScore, scoreKey } from './best-scores.ts';

describe('scoreKey', () => {
  test('combines decks and speed', () => {
    expect(scoreKey({ decks: 2, speed: 'fast' })).toBe('2-fast');
    expect(SCORE_KEYS).toHaveLength(9);
  });
});

describe('recordScore', () => {
  test('saves the first score for a combination', () => {
    const update = recordScore({}, { decks: 1, speed: 'normal' }, 70);
    expect(update).toEqual({ scores: { '1-normal': 70 }, isNewBest: true, previousBest: null });
  });

  test('replaces a lower best', () => {
    const update = recordScore({ '1-normal': 70 }, { decks: 1, speed: 'normal' }, 82);
    expect(update.scores).toEqual({ '1-normal': 82 });
    expect(update.isNewBest).toBe(true);
    expect(update.previousBest).toBe(70);
  });

  test('keeps a higher or equal best', () => {
    const scores = { '1-normal': 90 } as const;
    expect(recordScore(scores, { decks: 1, speed: 'normal' }, 90)).toEqual({
      scores,
      isNewBest: false,
      previousBest: 90,
    });
  });

  test('keeps other combinations apart', () => {
    const update = recordScore({ '1-normal': 90 }, { decks: 3, speed: 'slow' }, 40);
    expect(update.scores).toEqual({ '1-normal': 90, '3-slow': 40 });
    expect(bestFor(update.scores, { decks: 2, speed: 'slow' })).toBeNull();
  });
});

describe('parseBestScores', () => {
  test('keeps valid entries', () => {
    expect(parseBestScores({ '1-normal': 84, '2-fast': 0, '3-slow': 100 })).toEqual({
      '1-normal': 84,
      '2-fast': 0,
      '3-slow': 100,
    });
  });

  test('drops unknown keys and bad values', () => {
    expect(
      parseBestScores({
        '4-normal': 50,
        '1-turbo': 50,
        '1-slow': 101,
        '1-fast': -1,
        '2-normal': '9',
        '3-fast': 2.5,
      }),
    ).toEqual({});
  });

  test.each([[null], [undefined], [42], ['scores'], [[]]])('returns nothing for %p', (value) => {
    expect(parseBestScores(value)).toEqual({});
  });
});
