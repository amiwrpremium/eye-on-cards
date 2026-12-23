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
      saidTooFew: 1,
      saidTooMany: 1,
      missed: 1,
      averageAnswerMs: 1650,
      mistakes: [answers[1]!, answers[2]!, answers[3]!],
    });
  });

  test('handles a round with no questions', () => {
    expect(summarize({ config, answers: [] })).toMatchObject({
      questions: 0,
      correct: 0,
      percent: 0,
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
