import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_SETTINGS,
  isTheme,
  parseSettings,
  resolveTheme,
  type Settings,
} from './settings.ts';

describe('isTheme', () => {
  test('accepts the three themes only', () => {
    expect(['system', 'light', 'dark', 'sepia', null].map((value) => isTheme(value))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('resolveTheme', () => {
  test.each([
    ['system', false, 'light'],
    ['system', true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
  ] as const)('%s with a dark system %p is %s', (theme, isDark, resolved) => {
    expect(resolveTheme(theme, isDark)).toBe(resolved);
  });
});

describe('parseSettings', () => {
  test('defaults to system theme, sound and vibration on, one deck at normal speed', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      theme: 'system',
      fourColorSuits: false,
      sound: true,
      vibrate: true,
      round: {
        decks: 1,
        depth: 100,
        cardMs: 1500,
        answerMs: 5000,
        firstQuestion: 8,
        minGap: 3,
        maxGap: 5,
        questionMix: 'counts',
      },
    });
  });

  test('reads valid settings', () => {
    const saved: Settings = {
      theme: 'dark',
      fourColorSuits: true,
      sound: false,
      vibrate: false,
      round: {
        decks: 3,
        depth: 100,
        cardMs: 1300,
        answerMs: 5000,
        firstQuestion: 21,
        minGap: 1,
        maxGap: 10,
        questionMix: 'mixed',
      },
    };
    expect(parseSettings(saved)).toEqual(saved);
  });

  test('replaces each invalid field with its default', () => {
    expect(
      parseSettings({
        theme: 'neon',
        fourColorSuits: 'yes',
        sound: 1,
        vibrate: null,
        round: {
          decks: 9,
          depth: 100,
          cardMs: 1350,
          answerMs: 5000,
          firstQuestion: 2,
          minGap: 0,
          maxGap: 11,
          questionMix: 'all',
        },
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  test.each([
    [{ cardMs: 200 }],
    [{ cardMs: 10_100 }],
    [{ cardMs: '1500' }],
    [{ firstQuestion: 31 }],
    [{ firstQuestion: 8.5 }],
    [{ minGap: 6, maxGap: 4 }],
    [{ minGap: 3 }],
    [{ depth: 20 }],
    [{ depth: 105 }],
    [{ depth: 72 }],
    [{ answerMs: 1500 }],
    [{ answerMs: 15_500 }],
    [{ answerMs: 2250 }],
  ])('falls back to the defaults for %p', (round) => {
    expect(parseSettings({ round }).round).toEqual(DEFAULT_SETTINGS.round);
  });

  test.each([1, 4, 5, 8])('keeps %p decks', (decks) => {
    expect(parseSettings({ round: { decks } }).round.decks).toBe(decks);
  });

  test.each([25, 50, 85, 100])('keeps a shoe depth of %p%', (depth) => {
    expect(parseSettings({ round: { depth } }).round.depth).toBe(depth);
  });

  test.each([2000, 3500, 15_000])('keeps an answer time of %p ms', (answerMs) => {
    expect(parseSettings({ round: { answerMs } }).round.answerMs).toBe(answerMs);
  });

  test.each([300, 5000, 10_000])('keeps a card time of %p ms', (cardMs) => {
    expect(parseSettings({ round: { cardMs } }).round.cardMs).toBe(cardMs);
  });

  test('keeps the valid half of a round config', () => {
    expect(
      parseSettings({
        round: {
          decks: 4,
          depth: 100,
          cardMs: 'fast',
          answerMs: 5000,
          firstQuestion: 12,
          minGap: 'often',
          questionMix: 'mixed',
        },
      }).round,
    ).toEqual({
      decks: 4,
      depth: 100,
      cardMs: 1500,
      answerMs: 5000,
      firstQuestion: 12,
      minGap: 3,
      maxGap: 5,
      questionMix: 'mixed',
    });
  });

  test.each([[null], [undefined], ['dark'], [3]])('returns defaults for %p', (value) => {
    expect(parseSettings(value)).toEqual(DEFAULT_SETTINGS);
  });

  test('returns default round config when it is not an object', () => {
    expect(parseSettings({ round: 'fast' }).round).toEqual(DEFAULT_SETTINGS.round);
  });
});
