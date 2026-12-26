import { describe, expect, test } from 'bun:test';

import type { AnswerRecord } from './round.ts';
import type { RoundConfig } from './rules.ts';
import { leastCommonMultiple, percentOf, summarize } from './summary.ts';

// Four decks: a count offers 0 to 4, so a blind tap is right 1 time in 5.
const config: RoundConfig = {
  decks: 4,
  depth: 100,
  cardMs: 800,
  answerMs: 5000,
  firstQuestion: 8,
  minGap: 3,
  maxGap: 5,
  questionMix: 'counts',
};

function entry(correct: number, given: number | null, answerMs: number | null): AnswerRecord {
  return {
    position: 8,
    question: { kind: 'count', card: { rank: '7', suit: 'hearts' }, answer: correct },
    given,
    answerMs,
  };
}

function whichEntry(answer: number, given: number | null): AnswerRecord {
  const cards = [
    { rank: '7', suit: 'hearts' },
    { rank: 'Q', suit: 'spades' },
    { rank: '2', suit: 'clubs' },
    { rank: '5', suit: 'diamonds' },
  ] as const;
  return {
    position: 12,
    question: { kind: 'most', card: cards[answer]!, cards, counts: [0, 0, 0, 0], answer },
    given,
    answerMs: given === null ? null : 1000,
  };
}

describe('leastCommonMultiple', () => {
  test.each([
    [[4, 6], 12],
    [[2, 3, 4, 5], 60],
    [[2, 3, 4, 5, 6, 7, 8, 9, 4], 2520],
    [[7], 7],
    [[], 1],
  ])('of %p is %p', (numbers, multiple) => {
    expect(leastCommonMultiple(numbers)).toBe(multiple);
  });
});

describe('percentOf', () => {
  test.each([
    [9, 11, 82],
    [0, 11, 0],
    [11, 11, 100],
    [1, 3, 33],
    [2, 3, 67],
    [23, 40, 58],
    [0, 0, 0],
  ])('%p of %p is %p%', (part, whole, percent) => {
    expect(percentOf(part, whole)).toBe(percent);
  });
});

describe('summarize', () => {
  test('splits mistakes into too few, too many and missed', () => {
    const answers = [
      entry(1, 1, 1000),
      entry(2, 1, 2000),
      entry(0, 2, 3000),
      entry(1, null, null),
      entry(0, 0, 600),
    ];
    const summary = summarize({ config, answers });
    expect(summary).toEqual({
      config,
      questions: 5,
      correct: 2,
      percent: 40,
      chancePercent: 20,
      skill: 25,
      saidTooFew: 1,
      saidTooMany: 1,
      pickedWrongCard: 0,
      missed: 1,
      averageAnswerMs: 1650,
      mistakes: [answers[1]!, answers[2]!, answers[3]!],
    });
  });

  test('counts a wrong card apart from counts said too high or too low', () => {
    const answers = [whichEntry(3, 0), whichEntry(0, 3), whichEntry(1, 1), entry(2, 1, 900)];
    expect(summarize({ config, answers })).toMatchObject({
      correct: 1,
      saidTooFew: 1,
      saidTooMany: 0,
      pickedWrongCard: 2,
    });
  });

  test.each([
    [12, 12, 100],
    [7, 12, 48],
    [3, 12, 6],
    [2, 10, 0],
    [0, 12, -25],
  ])('scores skill above blind guessing: %p of %p counts right is %p', (right, asked, skill) => {
    const answers = Array.from({ length: asked }, (_, index) =>
      entry(1, index < right ? 1 : 0, 1000),
    );
    expect(summarize({ config, answers })).toMatchObject({ chancePercent: 20, skill });
  });

  test.each([
    [1, 50],
    [2, 33],
    [3, 25],
    [4, 20],
    [5, 17],
    [6, 14],
    [7, 13],
    [8, 11],
  ] as const)('with %p decks, blind taps get %p% of counts right', (decks: number, chance) => {
    const answers = Array.from({ length: 6 }, () => entry(1, 1, 1000));
    expect(summarize({ config: { ...config, decks }, answers }).chancePercent).toBe(chance);
  });

  test('takes out the one-in-two chance of a single deck: 6 of 8 right is 50 skill', () => {
    const answers = Array.from({ length: 8 }, (_, index) => entry(1, index < 6 ? 1 : 0, 1000));
    expect(summarize({ config: { ...config, decks: 1 }, answers })).toMatchObject({
      percent: 75,
      chancePercent: 50,
      skill: 50,
    });
  });

  test('counts in units every chance divides, so three decks and four cards add up exactly', () => {
    // A count at 1 in 4 with three decks, and a which-card question at 1 in 4: chance is 25%.
    const answers = [entry(1, 1, 900), whichEntry(0, 1)];
    expect(summarize({ config: { ...config, decks: 3 }, answers })).toMatchObject({
      percent: 50,
      chancePercent: 25,
      skill: 33,
    });
  });

  test('adds up exactly with eight decks, where a blind tap is right 1 in 9', () => {
    // 2 of 5 right is (2 − 5/9) ÷ (5 − 5/9), exactly 32.5%, so it rounds up.
    const answers = Array.from({ length: 5 }, (_, index) => entry(1, index < 2 ? 1 : 0, 900));
    expect(summarize({ config: { ...config, decks: 8 }, answers })).toMatchObject({
      percent: 40,
      chancePercent: 11,
      skill: 33,
    });
  });

  test('weighs each question by its own chance of a blind guess', () => {
    // Chance: three which-card questions at 1 in 4 and one count at 1 in 5, 19 / 80 in all.
    const answers = [whichEntry(3, 0), whichEntry(0, 3), whichEntry(1, 1), entry(2, 2, 900)];
    expect(summarize({ config, answers })).toMatchObject({
      percent: 50,
      chancePercent: 24,
      skill: 34,
    });
  });

  test('never scores a skill of minus zero', () => {
    // 10 right of 51 counts is a hair under what blind taps would get: -0.49%.
    const answers = Array.from({ length: 51 }, (_, index) => entry(1, index < 10 ? 1 : 0, 900));
    expect(Object.is(summarize({ config, answers }).skill, 0)).toBe(true);
  });

  test('handles a round with no questions', () => {
    expect(summarize({ config, answers: [] })).toMatchObject({
      questions: 0,
      correct: 0,
      percent: 0,
      chancePercent: 0,
      skill: 0,
      averageAnswerMs: null,
      mistakes: [],
    });
  });

  test('has no average time when every question timed out', () => {
    const summary = summarize({ config, answers: [entry(0, null, null)] });
    expect(summary.averageAnswerMs).toBeNull();
    expect(summary.missed).toBe(1);
  });
});
