import { describe, expect, test } from 'bun:test';

import {
  CARD_DISPLAY_MS,
  DECK_OPTIONS,
  DEFAULT_ROUND_CONFIG,
  FREQUENCY_OPTIONS,
  QUESTION_GAPS,
  isFirstQuestion,
  isFrequency,
  isQuestionMix,
  questionSchedule,
  SPEED_OPTIONS,
  isAnswerChoice,
  isDeckCount,
  isSpeed,
} from './rules.ts';

describe('rules', () => {
  test('defaults to one deck at normal speed, asking counts only', () => {
    expect(DEFAULT_ROUND_CONFIG).toEqual({
      decks: 1,
      speed: 'normal',
      firstQuestion: 8,
      frequency: 'normal',
      questionMix: 'counts',
    });
  });

  test('faster speeds show cards for less time', () => {
    const times = SPEED_OPTIONS.map((speed) => CARD_DISPLAY_MS[speed]);
    expect(times).toEqual(times.toSorted((a, b) => b - a));
  });

  test.each(FREQUENCY_OPTIONS)('%s questions have a valid gap range', (frequency) => {
    const { min, max } = QUESTION_GAPS[frequency];
    expect(min).toBeGreaterThan(0);
    expect(max).toBeGreaterThanOrEqual(min);
  });

  test('builds the schedule from the round rules', () => {
    expect(
      questionSchedule({ ...DEFAULT_ROUND_CONFIG, firstQuestion: 12, frequency: 'rarely' }),
    ).toEqual({
      firstAfter: 12,
      minGap: 5,
      maxGap: 8,
    });
  });
});

describe('isDeckCount', () => {
  test.each([1, 2, 3, 4])('accepts %p', (value) => {
    expect(isDeckCount(value)).toBe(true);
  });

  test.each([0, 5, '1', null, undefined, 1.5])('rejects %p', (value) => {
    expect(isDeckCount(value)).toBe(false);
  });
});

describe('isAnswerChoice', () => {
  test('accepts 0 and 1 with one deck', () => {
    expect([0, 1].every((value) => isAnswerChoice(value, 1))).toBe(true);
    expect([-1, 2, 4, 0.5, NaN].some((value) => isAnswerChoice(value, 1))).toBe(false);
  });

  test.each(DECK_OPTIONS)('accepts 0 up to %p, the number of decks', (decks) => {
    expect(isAnswerChoice(decks, decks)).toBe(true);
    expect(isAnswerChoice(decks + 1, decks)).toBe(false);
    expect(isAnswerChoice(0, decks)).toBe(true);
    expect(isAnswerChoice(-1, decks)).toBe(false);
  });
});

describe('isFirstQuestion and isFrequency', () => {
  test('accept only the offered choices', () => {
    expect([4, 8, 12, 16].every((value) => isFirstQuestion(value))).toBe(true);
    expect([0, 6, '8', null].some((value) => isFirstQuestion(value))).toBe(false);
    expect(['often', 'normal', 'rarely'].every((value) => isFrequency(value))).toBe(true);
    expect(['never', 1, null].some((value) => isFrequency(value))).toBe(false);
  });
});

describe('isQuestionMix', () => {
  test('accepts counts only or mixed', () => {
    expect(['counts', 'mixed'].every((value) => isQuestionMix(value))).toBe(true);
    expect(['which', 'Mixed', '', null, 1].some((value) => isQuestionMix(value))).toBe(false);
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
