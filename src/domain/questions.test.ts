import { describe, expect, test } from 'bun:test';

import { cardKey, type Card } from './cards.ts';
import { answerOptions, countFaces, pickCard, planAnswers, possibleAnswers } from './questions.ts';
import { mulberry32 } from './random.ts';
import { DECK_OPTIONS, DEFAULT_ROUND_CONFIG, questionSchedule, type DeckCount } from './rules.ts';
import { planQuestions } from './schedule.ts';
import { createShoe } from './shoe.ts';

const TWO_CLUBS: Card = { rank: '2', suit: 'clubs' };
const KING_HEARTS: Card = { rank: 'K', suit: 'hearts' };
const QUEEN_SPADES: Card = { rank: 'Q', suit: 'spades' };

function plannedRound(
  decks: DeckCount,
  seed: number,
): {
  shoe: readonly Card[];
  schedule: readonly number[];
  plan: number[];
} {
  const random = mulberry32(seed);
  const shoe = createShoe(decks, random);
  const schedule = planQuestions(shoe.length, random, questionSchedule(DEFAULT_ROUND_CONFIG));
  return { shoe, schedule, plan: planAnswers({ shoe, schedule, decks }, random) };
}

describe('answerOptions', () => {
  test.each([
    [1, [0, 1]],
    [2, [0, 1, 2]],
    [3, [0, 1, 2, 3]],
  ] as const)('with %p decks is %p', (decks, options) => {
    expect(answerOptions(decks)).toEqual(options);
  });
});

describe('countFaces', () => {
  test('counts copies of the same face', () => {
    const counts = countFaces([TWO_CLUBS, KING_HEARTS, TWO_CLUBS]);
    expect(counts.get('2C')).toBe(2);
    expect(counts.get('KH')).toBe(1);
    expect(counts.get('3C')).toBeUndefined();
  });
});

describe('possibleAnswers', () => {
  test('only offers counts some card actually has', () => {
    expect(possibleAnswers([], 2)).toEqual([0]);
    expect(possibleAnswers([TWO_CLUBS, KING_HEARTS, QUEEN_SPADES], 2)).toEqual([0, 1]);
  });

  test('leaves out the last two cards dealt', () => {
    expect(possibleAnswers([KING_HEARTS, QUEEN_SPADES], 1)).toEqual([0]);
  });
});

describe('planAnswers', () => {
  test.each(DECK_OPTIONS)('with %p decks plans one possible answer per question', (decks) => {
    for (let seed = 0; seed < 40; seed += 1) {
      const { shoe, schedule, plan } = plannedRound(decks, seed);
      expect(plan).toHaveLength(schedule.length);
      for (const [index, position] of schedule.entries()) {
        expect(possibleAnswers(shoe.slice(0, position), decks)).toContain(plan[index]!);
      }
    }
  });

  test.each(DECK_OPTIONS)('with %p decks spreads right answers evenly', (decks) => {
    const totals = answerOptions(decks).map(() => 0);
    let questions = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      for (const answer of plannedRound(decks, seed).plan) {
        totals[answer] = totals[answer]! + 1;
        questions += 1;
      }
    }
    const even = 1 / (decks + 1);
    for (const total of totals) {
      expect(Math.abs(total / questions - even)).toBeLessThan(0.02);
    }
  });

  test('keeps a one-deck round within one of an even split', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const { plan } = plannedRound(1, seed);
      const zeros = plan.filter((answer) => answer === 0).length;
      expect(Math.abs(zeros * 2 - plan.length)).toBeLessThanOrEqual(1);
    }
  });

  test('does not repeat the same order of answers', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 50; seed += 1) {
      orders.add(plannedRound(1, seed).plan.join(''));
    }
    expect(orders.size).toBeGreaterThan(45);
  });
});

describe('pickCard', () => {
  test('picks a card played the planned number of times', () => {
    const dealt = [TWO_CLUBS, KING_HEARTS, QUEEN_SPADES];
    expect(pickCard({ dealt, answer: 1 }, mulberry32(1))).toEqual({
      kind: 'count',
      card: TWO_CLUBS,
      answer: 1,
    });
  });

  test('never asks about the last two cards dealt', () => {
    const dealt = [TWO_CLUBS, KING_HEARTS, QUEEN_SPADES];
    for (let seed = 0; seed < 300; seed += 1) {
      const { card } = pickCard({ dealt, answer: 0 }, mulberry32(seed));
      expect(['KH', 'QS']).not.toContain(cardKey(card));
    }
  });

  test('refuses an answer no card has', () => {
    expect(() => pickCard({ dealt: [], answer: 1 }, mulberry32(1))).toThrow(RangeError);
  });
});
