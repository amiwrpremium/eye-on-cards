import { describe, expect, test } from 'bun:test';

import { cardKey, isSameFace, type Card } from './cards.ts';
import { pickQuestion, answerOptions, countFaces } from './questions.ts';
import { mulberry32 } from './random.ts';
import { DECK_OPTIONS, type DeckCount } from './rules.ts';
import { planQuestions } from './schedule.ts';
import { createShoe } from './shoe.ts';

function playRound(decks: DeckCount, seed: number): { answers: number[]; valid: boolean } {
  const random = mulberry32(seed);
  const shoe = createShoe(decks, random);
  const answers: number[] = [];
  let isValid = true;
  for (const position of planQuestions(shoe.length, random)) {
    const dealt = shoe.slice(0, position);
    const question = pickQuestion({ decks, dealt, previousAnswers: answers }, random);
    const timesPlayed = dealt.filter((card) => isSameFace(card, question.card)).length;
    const recent = dealt.slice(-2);
    if (timesPlayed !== question.answer || recent.some((card) => isSameFace(card, question.card))) {
      isValid = false;
    }
    answers.push(question.answer);
  }
  return { answers, valid: isValid };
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
    const cards: Card[] = [
      { rank: 'A', suit: 'spades' },
      { rank: '2', suit: 'hearts' },
      { rank: 'A', suit: 'spades' },
    ];
    const counts = countFaces(cards);
    expect(counts.get('AS')).toBe(2);
    expect(counts.get('2H')).toBe(1);
    expect(counts.get('3C')).toBeUndefined();
  });
});

describe('pickQuestion', () => {
  test.each(DECK_OPTIONS)('with %p decks the answer is always the true count', (decks) => {
    for (let seed = 0; seed < 60; seed += 1) {
      expect(playRound(decks, seed).valid).toBe(true);
    }
  });

  test('never asks about the last two cards dealt', () => {
    const dealt: Card[] = [
      { rank: '2', suit: 'clubs' },
      { rank: 'K', suit: 'hearts' },
      { rank: 'Q', suit: 'spades' },
    ];
    for (let seed = 0; seed < 300; seed += 1) {
      const { card } = pickQuestion({ decks: 1, dealt, previousAnswers: [] }, mulberry32(seed));
      expect(['KH', 'QS']).not.toContain(cardKey(card));
    }
  });

  test('asks about a card already played when that answer is behind', () => {
    const dealt: Card[] = [
      { rank: '2', suit: 'clubs' },
      { rank: 'K', suit: 'hearts' },
      { rank: 'Q', suit: 'spades' },
    ];
    const question = pickQuestion({ decks: 1, dealt, previousAnswers: [0, 0] }, mulberry32(1));
    expect(question).toEqual({ card: { rank: '2', suit: 'clubs' }, answer: 1 });
  });

  test('falls back to answers that are possible', () => {
    const question = pickQuestion(
      { decks: 2, dealt: [], previousAnswers: [0, 0, 0, 0] },
      mulberry32(1),
    );
    expect(question.answer).toBe(0);
  });

  test.each([
    [1, 0.4],
    [2, 0.25],
    [3, 0.17],
  ] as const)('with %p decks spreads right answers evenly', (decks, minimumShare) => {
    const totals = answerOptions(decks).map(() => 0);
    let questions = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      for (const answer of playRound(decks, seed).answers) {
        totals[answer] = totals[answer]! + 1;
        questions += 1;
      }
    }
    for (const total of totals) {
      expect(total / questions).toBeGreaterThan(minimumShare);
    }
  });

  // Near the end every card has been dealt, so only 1 is possible and the split can drift.
  test('keeps a one-deck round close to an even split', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const { answers } = playRound(1, seed);
      const zeros = answers.filter((answer) => answer === 0).length;
      expect(Math.abs(zeros * 2 - answers.length)).toBeLessThanOrEqual(3);
    }
  });
});
