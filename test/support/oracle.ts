import { cardKey, type Card } from '../../src/domain/cards.ts';
import type { Question } from '../../src/domain/questions.ts';
import type { RoundState } from '../../src/domain/round.ts';

/** The true answer, worked out independently of the game: how often `card` has been dealt. */
export function timesPlayed(state: Pick<RoundState, 'shoe' | 'dealt'>, card: Card): number {
  return state.shoe.slice(0, state.dealt).filter((dealt) => cardKey(dealt) === cardKey(card))
    .length;
}

/**
 * The true answer to any question, from the shoe alone: a count, or the place
 * of the card played the most or not at all.
 */
export function trueAnswer(state: Pick<RoundState, 'shoe' | 'dealt'>, question: Question): number {
  if (question.kind === 'count') {
    return timesPlayed(state, question.card);
  }
  const counts = question.cards.map((card) => timesPlayed(state, card));
  return counts.indexOf(question.kind === 'most' ? Math.max(...counts) : 0);
}
