import { describe, expect, test } from 'bun:test';

import {
  CARD_DISPLAY_MS,
  DEFAULT_ROUND_CONFIG,
  QUESTION_SCHEDULE,
  SPEED_OPTIONS,
  isDeckCount,
  isSpeed,
} from './rules.ts';

describe('rules', () => {
  test('defaults to one deck at normal speed', () => {
    expect(DEFAULT_ROUND_CONFIG).toEqual({ decks: 1, speed: 'normal' });
  });

  test('faster speeds show cards for less time', () => {
    const times = SPEED_OPTIONS.map((speed) => CARD_DISPLAY_MS[speed]);
    expect(times).toEqual(times.toSorted((a, b) => b - a));
  });

  test('question gaps are a valid range', () => {
    expect(QUESTION_SCHEDULE.minGap).toBeGreaterThan(0);
    expect(QUESTION_SCHEDULE.maxGap).toBeGreaterThanOrEqual(QUESTION_SCHEDULE.minGap);
  });
});

describe('isDeckCount', () => {
  test.each([1, 2, 3])('accepts %p', (value) => {
    expect(isDeckCount(value)).toBe(true);
  });

  test.each([0, 4, '1', null, undefined, 1.5])('rejects %p', (value) => {
    expect(isDeckCount(value)).toBe(false);
  });
});

describe('isSpeed', () => {
  test.each(['slow', 'normal', 'fast'])('accepts %p', (value) => {
    expect(isSpeed(value)).toBe(true);
  });

  test.each(['Slow', 'turbo', '', null, 1])('rejects %p', (value) => {
    expect(isSpeed(value)).toBe(false);
  });
});
