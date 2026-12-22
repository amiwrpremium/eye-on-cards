import { cardKey, type Card } from '../../src/domain/cards.ts';
import type { RoundState } from '../../src/domain/round.ts';

/** The true answer, worked out independently of the game: how often `card` has been dealt. */
export function timesPlayed(state: Pick<RoundState, 'shoe' | 'dealt'>, card: Card): number {
  return state.shoe.slice(0, state.dealt).filter((dealt) => cardKey(dealt) === cardKey(card))
    .length;
}
