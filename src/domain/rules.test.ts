import { describe, expect, test } from 'bun:test';

import {
  ANSWER_MS_OPTIONS,
  ANSWER_MS_RANGE,
  CARD_DISPLAY_MS,
  CARD_MS_RANGE,
  DECK_COUNTS,
  DECK_OPTIONS,
  DECK_RANGE,
  DEFAULT_ROUND_CONFIG,
  DEPTH_OPTIONS,
  DEPTH_RANGE,
  FIRST_QUESTION_OPTIONS,
  FIRST_QUESTION_RANGE,
  FREQUENCY_OPTIONS,
  QUESTION_GAPS,
  QUESTION_GAP_RANGE,
  SPEED_OPTIONS,
  frequencyFor,
  isAnswerChoice,
  isDeckCount,
  isInRange,
  isQuestionMix,
  cardsDealt,
  questionSchedule,
  shoeSize,
  speedFor,
} from './rules.ts';

describe('rules', () => {
  test('defaults to one deck at normal speed, asking counts only', () => {
    expect(DEFAULT_ROUND_CONFIG).toEqual({
      decks: 1,
      depth: 100,
      cardMs: 1500,
      answerMs: 5000,
      firstQuestion: 8,
      minGap: 3,
      maxGap: 5,
      questionMix: 'counts',
    });
    expect(speedFor(DEFAULT_ROUND_CONFIG.cardMs)).toBe('normal');
    expect(frequencyFor(DEFAULT_ROUND_CONFIG.minGap, DEFAULT_ROUND_CONFIG.maxGap)).toBe('normal');
  });

  test('lists the speeds from the shortest card time to the longest', () => {
    const times = SPEED_OPTIONS.map((speed) => CARD_DISPLAY_MS[speed]);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });

  test.each(FREQUENCY_OPTIONS)('%s questions have a gap range the slider can set', (frequency) => {
    const { min, max } = QUESTION_GAPS[frequency];
    expect(isInRange(min, QUESTION_GAP_RANGE)).toBe(true);
    expect(isInRange(max, QUESTION_GAP_RANGE)).toBe(true);
    expect(max).toBeGreaterThanOrEqual(min);
  });

  test('every speed button is a card time the slider can set', () => {
    expect(SPEED_OPTIONS.every((speed) => isInRange(CARD_DISPLAY_MS[speed], CARD_MS_RANGE))).toBe(
      true,
    );
  });

  test('every answer-time button is a time the slider can set', () => {
    expect(ANSWER_MS_OPTIONS.every((ms) => isInRange(ms, ANSWER_MS_RANGE))).toBe(true);
    const times: readonly number[] = ANSWER_MS_OPTIONS;
    expect(times).toContain(DEFAULT_ROUND_CONFIG.answerMs);
  });

  test('every shoe-depth button is a depth the slider can set, and the default deals it all', () => {
    expect(DEPTH_OPTIONS.every((depth) => isInRange(depth, DEPTH_RANGE))).toBe(true);
    expect(DEFAULT_ROUND_CONFIG.depth).toBe(DEPTH_RANGE.max);
    expect(DEPTH_RANGE.max).toBe(100);
  });

  test('every first-question button is a count the slider can set', () => {
    expect(FIRST_QUESTION_OPTIONS.every((count) => isInRange(count, FIRST_QUESTION_RANGE))).toBe(
      true,
    );
  });

  test('never asks before there is a played card to ask about', () => {
    // The last 2 cards are never asked about, so 3 is the first count that leaves one.
    expect(FIRST_QUESTION_RANGE.min).toBe(3);
  });

  test('builds the schedule from the round rules', () => {
    expect(
      questionSchedule({ ...DEFAULT_ROUND_CONFIG, firstQuestion: 12, minGap: 5, maxGap: 8 }),
    ).toEqual({
      firstAfter: 12,
      minGap: 5,
      maxGap: 8,
    });
  });
});

describe('shoe size and cards dealt', () => {
  test('has 52 cards a deck', () => {
    expect([shoeSize(1), shoeSize(8)]).toEqual([52, 416]);
  });

  test.each([
    [1, 100, 52],
    [1, 75, 39],
    [1, 25, 13],
    [8, 85, 354],
    [6, 50, 156],
  ])('with %p decks at %p% deals %p cards', (decks, depth, cards) => {
    expect(cardsDealt({ decks, depth })).toBe(cards);
  });
});

describe('isDeckCount', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8])('accepts %p', (value) => {
    expect(isDeckCount(value)).toBe(true);
  });

  test.each([0, 9, '1', null, undefined, 1.5])('rejects %p', (value) => {
    expect(isDeckCount(value)).toBe(false);
  });
});

describe('deck counts', () => {
  test('run from 1 to 8, every one a deck count', () => {
    expect(DECK_COUNTS).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(DECK_COUNTS.every((decks) => isDeckCount(decks))).toBe(true);
  });

  test('every deck button is a count the slider can set', () => {
    expect(DECK_OPTIONS.every((decks) => isInRange(decks, DECK_RANGE))).toBe(true);
  });
});

describe('isAnswerChoice', () => {
  test('accepts 0 and 1 with one deck', () => {
    expect([0, 1].every((value) => isAnswerChoice(value, 1))).toBe(true);
    expect([-1, 2, 4, 0.5, NaN].some((value) => isAnswerChoice(value, 1))).toBe(false);
  });

  test.each(DECK_COUNTS)('accepts 0 up to %p, the number of decks', (decks) => {
    expect(isAnswerChoice(decks, decks)).toBe(true);
    expect(isAnswerChoice(decks + 1, decks)).toBe(false);
    expect(isAnswerChoice(0, decks)).toBe(true);
    expect(isAnswerChoice(-1, decks)).toBe(false);
  });
});

describe('isInRange', () => {
  test('accepts the ends and every step between them', () => {
    expect([300, 400, 1300, 5000, 10_000].every((value) => isInRange(value, CARD_MS_RANGE))).toBe(
      true,
    );
  });

  test.each([200, 10_100, 1350, 1.5, NaN, '1500', null, undefined])('rejects %p', (value) => {
    expect(isInRange(value, CARD_MS_RANGE)).toBe(false);
  });

  test('takes every whole number in a range with steps of 1', () => {
    expect([1, 5, 10].every((value) => isInRange(value, QUESTION_GAP_RANGE))).toBe(true);
    expect([0, 11, 2.5].some((value) => isInRange(value, QUESTION_GAP_RANGE))).toBe(false);
  });
});

describe('speedFor and frequencyFor', () => {
  test.each(SPEED_OPTIONS)('name the %s card time', (speed) => {
    expect(speedFor(CARD_DISPLAY_MS[speed])).toBe(speed);
  });

  test('have no name for a custom card time', () => {
    expect(speedFor(1300)).toBeNull();
  });

  test.each(FREQUENCY_OPTIONS)('name the %s gaps', (frequency) => {
    const { min, max } = QUESTION_GAPS[frequency];
    expect(frequencyFor(min, max)).toBe(frequency);
  });

  test('have no name for custom gaps, even when one end matches', () => {
    expect(frequencyFor(3, 6)).toBeNull();
    expect(frequencyFor(4, 5)).toBeNull();
  });
});

describe('isQuestionMix', () => {
  test('accepts counts only or mixed', () => {
    expect(['counts', 'mixed'].every((value) => isQuestionMix(value))).toBe(true);
    expect(['which', 'Mixed', '', null, 1].some((value) => isQuestionMix(value))).toBe(false);
  });
});
