import { describe, expect, test } from 'bun:test';

import { cardKey } from './cards.ts';
import { mulberry32 } from './random.ts';
import { DECK_OPTIONS } from './rules.ts';
import { createShoe } from './shoe.ts';

describe('createShoe', () => {
  test.each(DECK_OPTIONS)('with %p decks has every face that many times', (decks) => {
    const shoe = createShoe(decks, mulberry32(decks));
    expect(shoe).toHaveLength(52 * decks);

    const counts = new Map<string, number>();
    for (const card of shoe) {
      counts.set(cardKey(card), (counts.get(cardKey(card)) ?? 0) + 1);
    }
    expect(counts.size).toBe(52);
    expect(new Set(counts.values())).toEqual(new Set([decks]));
  });

  test('is shuffled', () => {
    const shoe = createShoe(1, mulberry32(11));
    expect(shoe.slice(0, 13).every((card) => card.suit === 'spades')).toBe(false);
  });
});
