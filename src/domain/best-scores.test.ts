import { describe, expect, test } from 'bun:test';

import { bestFor, mergeBestScores, parseBestScores, recordScore, scoreKey } from './best-scores.ts';
import { DEFAULT_ROUND_CONFIG, type RoundConfig } from './rules.ts';

const STANDARD: RoundConfig = DEFAULT_ROUND_CONFIG;
const HARD: RoundConfig = {
  decks: 4,
  depth: 75,
  cardMs: 800,
  answerMs: 3000,
  firstQuestion: 16,
  minGap: 2,
  maxGap: 3,
  questionMix: 'mixed',
};
/** Slider values that match none of the buttons. */
const CUSTOM: RoundConfig = {
  decks: 2,
  depth: 55,
  cardMs: 1300,
  answerMs: 7500,
  firstQuestion: 21,
  minGap: 1,
  maxGap: 10,
  questionMix: 'counts',
};

describe('scoreKey', () => {
  test('combines every round setting, exact values included', () => {
    expect(scoreKey(STANDARD)).toBe('1-1500-8-3-5-counts-5000-100');
    expect(scoreKey(HARD)).toBe('4-800-16-2-3-mixed-3000-75');
    expect(scoreKey(CUSTOM)).toBe('2-1300-21-1-10-counts-7500-55');
  });
});

describe('recordScore', () => {
  test('saves the first score for a combination', () => {
    expect(recordScore({}, STANDARD, 70)).toEqual({
      scores: { '1-1500-8-3-5-counts-5000-100': 70 },
      isNewBest: true,
      previousBest: null,
    });
  });

  test('replaces a lower best', () => {
    const update = recordScore({ '1-1500-8-3-5-counts-5000-100': 70 }, STANDARD, 82);
    expect(update.scores).toEqual({ '1-1500-8-3-5-counts-5000-100': 82 });
    expect(update.isNewBest).toBe(true);
    expect(update.previousBest).toBe(70);
  });

  test('keeps a higher or equal best', () => {
    const scores = { '1-1500-8-3-5-counts-5000-100': 90 } as const;
    expect(recordScore(scores, STANDARD, 90)).toEqual({
      scores,
      isNewBest: false,
      previousBest: 90,
    });
  });

  test('keeps every exact combination apart', () => {
    const update = recordScore({ '1-1500-8-3-5-counts-5000-100': 90 }, HARD, 40);
    expect(update.scores).toEqual({
      '1-1500-8-3-5-counts-5000-100': 90,
      '4-800-16-2-3-mixed-3000-75': 40,
    });
    expect(bestFor(update.scores, { ...STANDARD, cardMs: 1400 })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, firstQuestion: 9 })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, maxGap: 6 })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, questionMix: 'mixed' })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, answerMs: 5500 })).toBeNull();
    expect(bestFor(update.scores, { ...STANDARD, depth: 95 })).toBeNull();
  });
});

describe('mergeBestScores', () => {
  test('keeps every combination from both, and the higher score where they share one', () => {
    expect(
      mergeBestScores(
        { '1-1500-8-3-5-counts-5000-100': 90, '4-800-16-2-3-mixed-3000-75': 40 },
        {
          '1-1500-8-3-5-counts-5000-100': 70,
          '4-800-16-2-3-mixed-3000-75': 55,
          '2-1300-21-1-10-counts-7500-55': 0,
        },
      ),
    ).toEqual({
      '1-1500-8-3-5-counts-5000-100': 90,
      '4-800-16-2-3-mixed-3000-75': 55,
      '2-1300-21-1-10-counts-7500-55': 0,
    });
  });

  test('changes neither input', () => {
    const current = { '1-1500-8-3-5-counts-5000-100': 90 } as const;
    const incoming = { '1-1500-8-3-5-counts-5000-100': 95 } as const;
    mergeBestScores(current, incoming);
    expect([current, incoming]).toEqual([
      { '1-1500-8-3-5-counts-5000-100': 90 },
      { '1-1500-8-3-5-counts-5000-100': 95 },
    ]);
  });
});

describe('parseBestScores', () => {
  test('keeps valid entries, custom values included', () => {
    const scores = {
      '1-1500-8-3-5-counts-5000-100': 84,
      '4-800-16-2-3-mixed-3000-75': 0,
      '2-1300-21-1-10-counts-7500-55': 100,
      '8-10000-30-1-10-mixed-15000-25': 55,
    };
    expect(parseBestScores(scores)).toEqual(scores);
  });

  test('reads keys saved before answer time as 5 seconds and the whole shoe', () => {
    const scores = parseBestScores({ '1-1500-8-3-5-counts': 84, '4-800-16-2-3-mixed': 40 });
    expect(scores).toEqual({
      '1-1500-8-3-5-counts-5000-100': 84,
      '4-800-16-2-3-mixed-5000-100': 40,
    });
    expect(bestFor(scores, STANDARD)).toBe(84);
  });

  test('reads keys saved before shoe depth as the whole shoe', () => {
    const scores = parseBestScores({
      '1-1500-8-3-5-counts-5000': 84,
      '4-800-16-2-3-mixed-3000': 40,
    });
    expect(scores).toEqual({
      '1-1500-8-3-5-counts-5000-100': 84,
      '4-800-16-2-3-mixed-3000-100': 40,
    });
    expect(bestFor(scores, STANDARD)).toBe(84);
  });

  test('keeps the higher score when older keys and a new one name the same rules', () => {
    expect(
      parseBestScores({
        '1-1500-8-3-5-counts-5000-100': 70,
        '1-1500-8-3-5-counts-5000': 80,
        '1-1500-8-3-5-counts': 84,
      }),
    ).toEqual({ '1-1500-8-3-5-counts-5000-100': 84 });
    expect(
      parseBestScores({ '1-1500-8-3-5-counts': 84, '1-1500-8-3-5-counts-5000-100': 90 }),
    ).toEqual({ '1-1500-8-3-5-counts-5000-100': 90 });
  });

  test('drops keys that name a setting instead of giving its number', () => {
    expect(
      parseBestScores({ '1-normal-8-normal-counts': 90, '2-fast-16-often': 75, '1-normal': 80 }),
    ).toEqual({});
  });

  test('drops keys outside the settings and bad values', () => {
    expect(
      parseBestScores({
        '9-1500-8-3-5-counts': 50,
        '0-1500-8-3-5-counts': 50,
        '1-200-8-3-5-counts': 50,
        '1-1350-8-3-5-counts': 50,
        '1-1500-2-3-5-counts': 50,
        '1-1500-31-3-5-counts': 50,
        '1-1500-8-0-5-counts': 50,
        '1-1500-8-3-11-counts': 50,
        '1-1500-8-6-4-counts': 50,
        '1-1500-8-3-5-which': 50,
        '1-1500-8-3-5': 50,
        '1-1500-8-3-5-counts-extra': 50,
        '1-1500-8-3-5-counts-1500': 50,
        '1-1500-8-3-5-counts-15500': 50,
        '1-1500-8-3-5-counts-2250': 50,
        '1-1500-8-3-5-counts-5000-20': 50,
        '1-1500-8-3-5-counts-5000-105': 50,
        '1-1500-8-3-5-counts-5000-72': 50,
        '1-1500-8-3-5-counts-5000-100-extra': 50,
        '1-1500-9-3-5-counts': 101,
        '1-1500-10-3-5-counts': -1,
        '1-1500-11-3-5-counts': '9',
        '1-1500-12-3-5-counts': 2.5,
      }),
    ).toEqual({});
  });

  test('writes every key it keeps the way scoreKey does', () => {
    expect(Object.keys(parseBestScores({ '01-1500-08-3-5-counts-03000-075': 60 }))).toEqual([
      '1-1500-8-3-5-counts-3000-75',
    ]);
  });

  test.each([[null], [undefined], [42], ['scores'], [[]]])('returns nothing for %p', (value) => {
    expect(parseBestScores(value)).toEqual({});
  });
});
