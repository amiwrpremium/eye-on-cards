import { createDeck, type Card } from './cards.ts';
import type { Random } from './random.ts';
import type { DeckCount } from './rules.ts';
import { shuffle } from './shuffle.ts';

/** All decks shuffled together into one pile, like a casino shoe. */
export function createShoe(decks: DeckCount, random: Random): readonly Card[] {
  const cards = Array.from({ length: decks }, () => createDeck()).flat();
  return shuffle(cards, random);
}
