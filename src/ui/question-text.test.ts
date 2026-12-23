import { describe, expect, test } from 'bun:test';

import type { Card } from '../domain/cards.ts';
import type { Question } from '../domain/questions.ts';
import { cardList, givenText, promptText, timesAt, truthText } from './question-text.ts';

const CARDS: readonly Card[] = [
  { rank: '7', suit: 'hearts' },
  { rank: 'Q', suit: 'spades' },
  { rank: '2', suit: 'clubs' },
  { rank: 'A', suit: 'diamonds' },
];

const COUNT: Question = { kind: 'count', card: CARDS[0]!, answer: 2 };
const MOST: Question = {
  kind: 'most',
  card: CARDS[1]!,
  cards: CARDS,
  counts: [1, 2, 0, 1],
  answer: 1,
};
const UNPLAYED: Question = {
  kind: 'unplayed',
  card: CARDS[2]!,
  cards: CARDS,
  counts: [1, 2, 0, 1],
  answer: 2,
};

describe('question text', () => {
  test('asks each kind of question', () => {
    expect((['count', 'most', 'unplayed'] as const).map((kind) => promptText(kind))).toEqual([
      'How many times has this card been played?',
      'Which of these cards has been played the most?',
      "Which of these cards hasn't been played yet?",
    ]);
  });

  test('lists the cards to choose from', () => {
    expect(cardList(CARDS)).toBe('7 of hearts, Queen of spades, 2 of clubs, or Ace of diamonds');
  });

  test('says how often a card was played', () => {
    expect([timesAt(MOST, 0), timesAt(MOST, 1), timesAt(MOST, 2)]).toEqual([
      '1 time',
      '2 times',
      '0 times',
    ]);
  });

  test('states the right answer', () => {
    expect([truthText(COUNT), truthText(MOST), truthText(UNPLAYED)]).toEqual([
      'It was played 2 times.',
      'The Queen of spades was played the most, 2 times.',
      "The 2 of clubs hadn't been played.",
    ]);
  });

  test("repeats the player's answer", () => {
    expect([givenText(COUNT, 3), givenText(MOST, 0), givenText(UNPLAYED, 1)]).toEqual([
      'You said 3',
      'You picked the 7 of hearts, played 1 time',
      'You picked the Queen of spades, played 2 times',
    ]);
  });
});
