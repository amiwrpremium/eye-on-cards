/**
 * Chooses the card to ask about. Right answers are spread evenly across
 * 0..decks, so tapping the same number every time scores badly.
 * @module
 */

import { cardKey, createDeck, type Card, type CardKey } from './cards.ts';
import { pickOne, type Random } from './random.ts';
import { ANSWER_BALANCE_TOLERANCE, QUESTION_SCHEDULE, type DeckCount } from './rules.ts';

export interface Question {
  readonly card: Card;
  /** How many times the card has been played so far: the right answer. */
  readonly answer: number;
}

export interface QuestionContext {
  readonly decks: DeckCount;
  /** Cards dealt so far, oldest first. */
  readonly dealt: readonly Card[];
  /** Right answers of the questions already asked this round. */
  readonly previousAnswers: readonly number[];
}

export type QuestionPicker = (context: QuestionContext, random: Random) => Question;

const ALL_FACES = createDeck();

/** How many times each card face appears in `cards`. */
export function countFaces(cards: readonly Card[]): ReadonlyMap<CardKey, number> {
  const counts = new Map<CardKey, number>();
  for (const card of cards) {
    const key = cardKey(card);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** Possible answers for a round with this many decks: 0 up to the number of decks. */
export function answerOptions(decks: DeckCount): readonly number[] {
  return Array.from({ length: decks + 1 }, (_, index) => index);
}

/**
 * Picks the answer first, then a card with that answer. Only answers that
 * have fallen behind the others by no more than the tolerance are eligible.
 */
export const pickQuestion: QuestionPicker = (context, random) => {
  const counts = countFaces(context.dealt);
  const recent = new Set(
    context.dealt.slice(-QUESTION_SCHEDULE.skipRecent).map((card) => cardKey(card)),
  );

  const candidatesByAnswer = answerOptions(context.decks)
    .map((answer) => ({
      answer,
      cards: ALL_FACES.filter((face) => {
        const key = cardKey(face);
        return !recent.has(key) && (counts.get(key) ?? 0) === answer;
      }),
      used: context.previousAnswers.filter((previous) => previous === answer).length,
    }))
    .filter((option) => option.cards.length > 0);

  const leastUsed = Math.min(...candidatesByAnswer.map((option) => option.used));
  const eligible = candidatesByAnswer.filter(
    (option) => option.used <= leastUsed + ANSWER_BALANCE_TOLERANCE,
  );
  const chosen = pickOne(random, eligible);
  return { card: pickOne(random, chosen.cards), answer: chosen.answer };
};
