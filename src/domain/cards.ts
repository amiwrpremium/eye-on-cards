/**
 * Playing cards: suits, ranks and helpers to name and compare them.
 * @module
 */

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];

/** One of every rank in every suit. */
export const CARDS_PER_DECK = RANKS.length * SUITS.length;

export interface Card {
  readonly rank: Rank;
  readonly suit: Suit;
}

/** A stable id for a card face, for example `10H` or `QS`. Copies from different decks share it. */
export type CardKey = `${Rank}${'S' | 'H' | 'D' | 'C'}`;

const SUIT_CODES = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' } as const;

const RANK_NAMES: Readonly<Record<Rank, string>> = {
  A: 'Ace',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
};

export function cardKey(card: Card): CardKey {
  return `${card.rank}${SUIT_CODES[card.suit]}`;
}

/** Spoken name, for example "Queen of hearts". */
export function cardName(card: Card): string {
  return `${RANK_NAMES[card.rank]} of ${card.suit}`;
}

/** One standard 52-card deck in a fixed order: suit by suit, ace to king. */
export function createDeck(): readonly Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
}
