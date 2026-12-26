import { describe, expect, test } from 'bun:test';

import { CARDS_PER_DECK, RANKS, SUITS, cardKey, cardName, createDeck } from './cards.ts';

describe('createDeck', () => {
  test('has CARDS_PER_DECK cards: 52', () => {
    expect(createDeck()).toHaveLength(CARDS_PER_DECK);
    expect(CARDS_PER_DECK).toBe(52);
  });

  test('has 52 unique cards', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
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
