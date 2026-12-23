import { describe, expect, test } from 'bun:test';

import { trueAnswer } from '../../test/support/oracle.ts';

import { cardKey, createDeck, type Card } from './cards.ts';
import {
  answerOptions,
  choiceCount,
  countFaces,
  isAnswerFor,
  pickCard,
  pickChoices,
  pickQuestion,
  planAnswers,
  possibleAnswers,
  possibleWhichKinds,
  type PlannedQuestion,
  type Question,
  type WhichQuestion,
} from './questions.ts';
import { mulberry32 } from './random.ts';
import {
  DECK_COUNTS,
  DECK_OPTIONS,
  DEFAULT_ROUND_CONFIG,
  questionSchedule,
  type QuestionMix,
} from './rules.ts';
import { planQuestions } from './schedule.ts';
import { createShoe } from './shoe.ts';

const TWO_CLUBS: Card = { rank: '2', suit: 'clubs' };
const KING_HEARTS: Card = { rank: 'K', suit: 'hearts' };
const QUEEN_SPADES: Card = { rank: 'Q', suit: 'spades' };
const FIVE_DIAMONDS: Card = { rank: '5', suit: 'diamonds' };
const ACE_CLUBS: Card = { rank: 'A', suit: 'clubs' };
const DECK = createDeck();

function plannedRound(
  decks: number,
  seed: number,
  questionMix: QuestionMix = 'counts',
): {
  shoe: readonly Card[];
  schedule: readonly number[];
  plan: PlannedQuestion[];
} {
  const random = mulberry32(seed);
  const shoe = createShoe(decks, random);
  const schedule = planQuestions(shoe.length, random, questionSchedule(DEFAULT_ROUND_CONFIG));
  return { shoe, schedule, plan: planAnswers({ shoe, schedule, decks, questionMix }, random) };
}

/**
 * How many seeded rounds a test plays for this many decks. A round asks about
 * as many more questions as it has decks, so fewer rounds check the same
 * number of questions, and the 8-deck tests stay as quick as the 1-deck ones.
 */
function seedsFor(decks: number, oneDeck: number): number {
  return Math.ceil(oneDeck / decks);
}

function tally<T>(values: readonly T[]): Map<T, number> {
  const counts = new Map<T, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/**
 * How far apart "most" and "unplayed" can come out over these which-card
 * questions: as close as one, unless too many of them allow only one kind.
 */
function closestSplit(kindsBySlot: readonly (readonly string[])[]): number {
  const only = (kind: string): number =>
    kindsBySlot.filter((kinds) => kinds.length === 1 && kinds[0] === kind).length;
  const either = kindsBySlot.filter((kinds) => kinds.length > 1).length;
  return Math.max(1, Math.abs(only('most') - only('unplayed')) - either);
}

function isWhich(question: Question): question is WhichQuestion {
  return question.kind !== 'count';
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

describe('choiceCount', () => {
  test.each([
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
  ] as const)('offers a count from 0 to the number of decks: %p decks, %p answers', (decks, n) => {
    expect(choiceCount('count', decks)).toBe(n);
  });

  test('offers four cards whatever the decks', () => {
    expect([choiceCount('most', 1), choiceCount('unplayed', 4)]).toEqual([4, 4]);
  });
});

describe('isAnswerFor', () => {
  const count: Question = { kind: 'count', card: TWO_CLUBS, answer: 0 };
  const which: Question = {
    kind: 'most',
    card: TWO_CLUBS,
    cards: [TWO_CLUBS, KING_HEARTS, QUEEN_SPADES, FIVE_DIAMONDS],
    counts: [1, 0, 0, 0],
    answer: 0,
  };

  test('takes counts from 0 to the number of decks for a count question', () => {
    expect([0, 1, 2, 3, 4].every((given) => isAnswerFor(count, given, 4))).toBe(true);
    expect([-1, 5, 0.5, NaN].some((given) => isAnswerFor(count, given, 4))).toBe(false);
    expect([0, 1].every((given) => isAnswerFor(count, given, 1))).toBe(true);
    expect(isAnswerFor(count, 2, 1)).toBe(false);
  });

  test('takes the places of the four cards for a which-card question', () => {
    expect([0, 1, 2, 3].every((given) => isAnswerFor(which, given, 1))).toBe(true);
    expect([-1, 4, 0.5, NaN, Infinity].some((given) => isAnswerFor(which, given, 1))).toBe(false);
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

describe('possibleWhichKinds', () => {
  test('needs a card played before the last two for "most"', () => {
    expect(possibleWhichKinds([])).toEqual([]);
    expect(possibleWhichKinds([KING_HEARTS, QUEEN_SPADES])).toEqual([]);
    expect(possibleWhichKinds([TWO_CLUBS, KING_HEARTS, QUEEN_SPADES])).toEqual(['most']);
  });

  test('needs three played cards before the last two for "unplayed"', () => {
    const dealt = [TWO_CLUBS, FIVE_DIAMONDS, ACE_CLUBS, KING_HEARTS, QUEEN_SPADES];
    expect(possibleWhichKinds(dealt)).toEqual(['most', 'unplayed']);
  });

  test('needs three cards played fewer times for "most"', () => {
    expect(possibleWhichKinds(DECK.slice(0, 50))).toEqual(['unplayed']);
    expect(possibleWhichKinds(DECK)).toEqual([]);
  });
});

describe('planAnswers', () => {
  test.each(DECK_COUNTS)('with %p decks plans one possible answer per question', (decks) => {
    for (let seed = 0; seed < seedsFor(decks, 40); seed += 1) {
      const { shoe, schedule, plan } = plannedRound(decks, seed);
      expect(plan).toHaveLength(schedule.length);
      for (const [index, position] of schedule.entries()) {
        expect(plan[index]?.kind).toBe('count');
        expect(possibleAnswers(shoe.slice(0, position), decks)).toContain(plan[index]!.answer);
      }
    }
  });

  test.each(DECK_COUNTS)('with %p decks spreads right answers evenly', (decks) => {
    const totals = answerOptions(decks).map(() => 0);
    let questions = 0;
    for (let seed = 0; seed < seedsFor(decks, 400); seed += 1) {
      for (const { answer } of plannedRound(decks, seed).plan) {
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
      const zeros = plan.filter(({ answer }) => answer === 0).length;
      expect(Math.abs(zeros * 2 - plan.length)).toBeLessThanOrEqual(1);
    }
  });

  test('does not repeat the same order of answers', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 50; seed += 1) {
      orders.add(
        plannedRound(1, seed)
          .plan.map(({ answer }) => answer)
          .join(''),
      );
    }
    expect(orders.size).toBeGreaterThan(45);
  });
});

describe('planAnswers in a mixed round', () => {
  test.each(DECK_COUNTS)('with %p decks plans only questions the cards allow', (decks) => {
    for (let seed = 0; seed < seedsFor(decks, 40); seed += 1) {
      const { shoe, schedule, plan } = plannedRound(decks, seed, 'mixed');
      for (const [index, position] of schedule.entries()) {
        const { kind, answer } = plan[index]!;
        const dealt = shoe.slice(0, position);
        const random = mulberry32(seed);
        const question = pickQuestion({ kind, answer, dealt }, random);
        expect(trueAnswer({ shoe, dealt: position }, question)).toBe(answer);
        if (kind === 'count') {
          expect(possibleAnswers(dealt, decks)).toContain(answer);
        } else {
          expect(possibleWhichKinds(dealt)).toContain(kind);
        }
      }
    }
  });

  test.each(DECK_COUNTS)('with %p decks asks counts and which-card questions evenly', (decks) => {
    for (let seed = 0; seed < seedsFor(decks, 100); seed += 1) {
      const { shoe, schedule, plan } = plannedRound(decks, seed, 'mixed');
      const counts = plan.filter(({ kind }) => kind === 'count').length;
      expect(Math.abs(counts * 2 - plan.length)).toBeLessThanOrEqual(1);
      const whichSlots = plan.map((_, slot) => slot).filter((slot) => plan[slot]?.kind !== 'count');
      const most = whichSlots.filter((slot) => plan[slot]?.kind === 'most').length;
      const kindsBySlot = whichSlots.map((slot) =>
        possibleWhichKinds(shoe.slice(0, schedule[slot])),
      );
      expect(Math.abs(most * 2 - whichSlots.length)).toBeLessThanOrEqual(closestSplit(kindsBySlot));
    }
  });

  test.each(DECK_OPTIONS)('with %p decks asks "most" and "unplayed" about equally', (decks) => {
    const kinds: string[] = [];
    for (let seed = 0; seed < 100; seed += 1) {
      kinds.push(...plannedRound(decks, seed, 'mixed').plan.map(({ kind }) => kind));
    }
    const totals = tally(kinds);
    const which = (totals.get('most') ?? 0) + (totals.get('unplayed') ?? 0);
    expect(Math.abs((totals.get('most') ?? 0) / which - 0.5)).toBeLessThan(0.03);
  });

  test('with 8 decks asks "unplayed" less, as every card gets played by mid-round', () => {
    const kinds: string[] = [];
    for (let seed = 0; seed < seedsFor(8, 100); seed += 1) {
      kinds.push(...plannedRound(8, seed, 'mixed').plan.map(({ kind }) => kind));
    }
    const totals = tally(kinds);
    expect(totals.get('unplayed') ?? 0).toBeGreaterThan(0);
    expect(totals.get('unplayed') ?? 0).toBeLessThan(totals.get('most') ?? 0);
  });

  test.each(DECK_COUNTS)('with %p decks puts the right card in every place evenly', (decks) => {
    for (let seed = 0; seed < seedsFor(decks, 100); seed += 1) {
      const places = plannedRound(decks, seed, 'mixed')
        .plan.filter(({ kind }) => kind !== 'count')
        .map(({ answer }) => answer);
      const totals = [0, 1, 2, 3].map((place) => tally(places).get(place) ?? 0);
      expect(Math.max(...totals) - Math.min(...totals)).toBeLessThanOrEqual(1);
    }
  });

  test('still spreads count answers evenly', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const counts = plannedRound(1, seed, 'mixed').plan.filter(({ kind }) => kind === 'count');
      const zeros = counts.filter(({ answer }) => answer === 0).length;
      expect(Math.abs(zeros * 2 - counts.length)).toBeLessThanOrEqual(1);
    }
  });

  test('falls back to counts where no which-card question fits', () => {
    const shoe = DECK;
    const plan = planAnswers(
      { shoe, schedule: [52, 4], decks: 1, questionMix: 'mixed' },
      mulberry32(3),
    );
    expect(plan[0]).toEqual({ kind: 'count', answer: 1 });
    expect(plan[1]?.kind).toBe('most');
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

describe('pickChoices', () => {
  const random = mulberry32(5);
  const shoe = createShoe(3, random);

  test.each([0, 1, 2, 3])('puts the card played the most at place %p', (answer) => {
    for (let dealt = 8; dealt <= 150; dealt += 7) {
      const question = pickChoices('most', { dealt: shoe.slice(0, dealt), answer }, random);
      const { counts, cards } = question;
      expect(cards).toHaveLength(4);
      expect(new Set(cards.map((card) => cardKey(card))).size).toBe(4);
      expect(trueAnswer({ shoe, dealt }, question)).toBe(answer);
      expect(question.card).toEqual(cards[answer]!);
      expect(counts.filter((count) => count >= counts[answer]!)).toEqual([counts[answer]!]);
    }
  });

  test.each([0, 1, 2, 3])('puts the card not played yet at place %p', (answer) => {
    // Late in the shoe every face has been played, so "unplayed" can't be asked.
    for (let dealt = 8; possibleWhichKinds(shoe.slice(0, dealt)).includes('unplayed'); dealt += 7) {
      const question = pickChoices('unplayed', { dealt: shoe.slice(0, dealt), answer }, random);
      expect(question.counts[answer]).toBe(0);
      expect(question.counts.filter((count) => count === 0)).toHaveLength(1);
      expect(trueAnswer({ shoe, dealt }, question)).toBe(answer);
    }
  });

  test('never offers the last two cards dealt', () => {
    const dealt = [TWO_CLUBS, FIVE_DIAMONDS, ACE_CLUBS, KING_HEARTS, QUEEN_SPADES];
    for (let seed = 0; seed < 100; seed += 1) {
      for (const kind of ['most', 'unplayed'] as const) {
        const { cards } = pickChoices(kind, { dealt, answer: seed % 4 }, mulberry32(seed));
        expect(cards.map((card) => cardKey(card))).not.toContain('KH');
        expect(cards.map((card) => cardKey(card))).not.toContain('QS');
      }
    }
  });

  test('refuses a place past the fourth card or a question the cards do not allow', () => {
    const dealt = [TWO_CLUBS, KING_HEARTS, QUEEN_SPADES];
    expect(() => pickChoices('most', { dealt, answer: 4 }, mulberry32(1))).toThrow(RangeError);
    expect(() => pickChoices('unplayed', { dealt, answer: 0 }, mulberry32(1))).toThrow(RangeError);
  });
});

describe('pickQuestion', () => {
  test('picks cards for the planned kind', () => {
    const dealt = [TWO_CLUBS, FIVE_DIAMONDS, ACE_CLUBS, KING_HEARTS, QUEEN_SPADES];
    expect(pickQuestion({ kind: 'count', answer: 1, dealt }, mulberry32(1)).kind).toBe('count');
    const most = pickQuestion({ kind: 'most', answer: 2, dealt }, mulberry32(1));
    expect(isWhich(most) && most.counts).toEqual([0, 0, 1, 0]);
    const unplayed = pickQuestion({ kind: 'unplayed', answer: 3, dealt }, mulberry32(1));
    expect(isWhich(unplayed) && unplayed.counts).toEqual([1, 1, 1, 0]);
  });
});
