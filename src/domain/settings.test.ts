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
        cardMs: 1500,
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
        cardMs: 1300,
        firstQuestion: 21,
        minGap: 1,
        maxGap: 10,
        questionMix: 'mixed',
      },
    };
    expect(parseSettings(saved)).toEqual(saved);
  });

  test('turns the named speed and frequency of older settings into their numbers', () => {
    expect(
      parseSettings({
        round: {
          decks: 2,
          speed: 'fast',
          firstQuestion: 12,
          frequency: 'rarely',
          questionMix: 'counts',
        },
      }).round,
    ).toEqual({
      decks: 2,
      cardMs: 800,
      firstQuestion: 12,
      minGap: 5,
      maxGap: 8,
      questionMix: 'counts',
    });
  });

  test('prefers the numbers to an old name when both are saved', () => {
    expect(
      parseSettings({
        round: { cardMs: 1300, speed: 'fast', minGap: 2, maxGap: 9, frequency: 'often' },
      }).round,
    ).toMatchObject({ cardMs: 1300, minGap: 2, maxGap: 9 });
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
          cardMs: 1350,
          speed: 'warp',
          firstQuestion: 2,
          minGap: 0,
          maxGap: 11,
          frequency: 'never',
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
  ])('falls back to the defaults for %p', (round) => {
    expect(parseSettings({ round }).round).toEqual(DEFAULT_SETTINGS.round);
  });

  test.each([1, 4, 5, 8])('keeps %p decks', (decks) => {
    expect(parseSettings({ round: { decks } }).round.decks).toBe(decks);
  });

  test.each([300, 5000, 10_000])('keeps a card time of %p ms', (cardMs) => {
    expect(parseSettings({ round: { cardMs } }).round.cardMs).toBe(cardMs);
  });

  test('keeps the valid half of a round config', () => {
    expect(
      parseSettings({
        round: {
          decks: 4,
          speed: 'warp',
          firstQuestion: 12,
          frequency: 'never',
          questionMix: 'mixed',
        },
      }).round,
    ).toEqual({
      decks: 4,
      cardMs: 1500,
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
