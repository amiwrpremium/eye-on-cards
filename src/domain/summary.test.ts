import { describe, expect, test } from 'bun:test';

import type { AnswerRecord } from './round.ts';
import type { RoundConfig } from './rules.ts';
import { percentOf, summarize } from './summary.ts';

const config: RoundConfig = {
  decks: 2,
  speed: 'fast',
  firstQuestion: 8,
  frequency: 'normal',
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
