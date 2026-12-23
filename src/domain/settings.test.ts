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
        speed: 'normal',
        firstQuestion: 8,
        frequency: 'normal',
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
        speed: 'fast',
        firstQuestion: 8,
        frequency: 'normal',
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
          speed: 'warp',
          firstQuestion: 7,
          frequency: 'never',
          questionMix: 'all',
        },
      }),
    ).toEqual(DEFAULT_SETTINGS);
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
      speed: 'normal',
      firstQuestion: 12,
      frequency: 'normal',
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
