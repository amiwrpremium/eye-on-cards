import { describe, expect, test } from 'bun:test';

import {
  CARDS_PER_DECK,
  RANKS,
  SUITS,
  cardKey,
  cardName,
  createDeck,
  isRed,
  isSameFace,
} from './cards.ts';

describe('createDeck', () => {
  test('has 52 unique cards', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(CARDS_PER_DECK).toBe(52);
    expect(new Set(deck.map((card) => cardKey(card))).size).toBe(52);
  });

  test('has every rank of every suit', () => {
    const deck = createDeck();
    for (const suit of SUITS) {
      expect(deck.filter((card) => card.suit === suit).map((card) => card.rank)).toEqual([
        ...RANKS,
      ]);
    }
  });
});

describe('cardKey', () => {
  test.each([
    [{ rank: 'A', suit: 'spades' }, 'AS'],
    [{ rank: '10', suit: 'hearts' }, '10H'],
    [{ rank: 'Q', suit: 'diamonds' }, 'QD'],
    [{ rank: '7', suit: 'clubs' }, '7C'],
  ] as const)('%o is %s', (card, key) => {
    expect(cardKey(card)).toBe(key);
  });
});

describe('cardName', () => {
  test.each([
    [{ rank: 'A', suit: 'spades' }, 'Ace of spades'],
    [{ rank: 'J', suit: 'clubs' }, 'Jack of clubs'],
    [{ rank: 'Q', suit: 'hearts' }, 'Queen of hearts'],
    [{ rank: 'K', suit: 'diamonds' }, 'King of diamonds'],
    [{ rank: '9', suit: 'hearts' }, '9 of hearts'],
  ] as const)('%o is %s', (card, name) => {
    expect(cardName(card)).toBe(name);
  });
});

describe('isRed', () => {
  test('hearts and diamonds are red, spades and clubs are black', () => {
    expect(SUITS.filter((suit) => isRed(suit))).toEqual(['hearts', 'diamonds']);
  });
});

describe('isSameFace', () => {
  test('matches rank and suit', () => {
    expect(isSameFace({ rank: '5', suit: 'clubs' }, { rank: '5', suit: 'clubs' })).toBe(true);
    expect(isSameFace({ rank: '5', suit: 'clubs' }, { rank: '5', suit: 'spades' })).toBe(false);
    expect(isSameFace({ rank: '5', suit: 'clubs' }, { rank: '6', suit: 'clubs' })).toBe(false);
  });
});
