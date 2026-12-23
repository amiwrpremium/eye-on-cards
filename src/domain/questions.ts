/**
 * Choosing what to ask. The right answers for a whole round are planned up
 * front so they come out as even as the shoe allows across 0..decks; tapping
 * the same number every time then scores badly. Each card is picked when its
 * question comes up.
 * @module
 */

import { cardKey, createDeck, type Card, type CardKey } from './cards.ts';
import { pickOne, type Random } from './random.ts';
import { RECENT_CARDS_SKIPPED, type DeckCount } from './rules.ts';
import { shuffle } from './shuffle.ts';

/** "How many times has this card been played?" */
export interface CountQuestion {
  readonly kind: 'count';
  readonly card: Card;
  /** How many times the card has been played so far: the right answer. */
  readonly answer: number;
}

export type Question = CountQuestion;

export interface CardRequest {
  /** Cards dealt so far, oldest first. */
  readonly dealt: readonly Card[];
  /** The planned right answer for this question. */
  readonly answer: number;
}

/** Picks the card to ask about, given the planned answer. Swappable in tests. */
export type CardPicker = (request: CardRequest, random: Random) => Question;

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

/** Faces played exactly `answer` times, leaving out the most recent cards. */
function facesPlayed(dealt: readonly Card[], answer: number): Card[] {
  const counts = countFaces(dealt);
  const recent = new Set(dealt.slice(-RECENT_CARDS_SKIPPED).map((card) => cardKey(card)));
  return ALL_FACES.filter((face) => {
    const key = cardKey(face);
    return !recent.has(key) && (counts.get(key) ?? 0) === answer;
  });
}

/** Answers that some card could have after `dealt`. */
export function possibleAnswers(dealt: readonly Card[], decks: DeckCount): number[] {
  return answerOptions(decks).filter((answer) => facesPlayed(dealt, answer).length > 0);
}

export interface PlanRequest {
  readonly shoe: readonly Card[];
  /** Cards dealt before each question. */
  readonly schedule: readonly number[];
  readonly decks: DeckCount;
}

/**
 * Plans the right answer of every question. Questions with the fewest
 * possible answers are filled first; each takes the possible answer used least
 * so far, at random among ties. Equal questions are visited in random order,
 * so the sequence of answers can't be guessed from the ones already shown.
 */
export function planAnswers({ shoe, schedule, decks }: PlanRequest, random: Random): number[] {
  const possible = schedule.map((position) => possibleAnswers(shoe.slice(0, position), decks));
  const used = answerOptions(decks).map(() => 0);
  const plan = schedule.map(() => 0);
  const order = shuffle(
    schedule.map((_, index) => index),
    random,
  ).toSorted((a, b) => (possible[a]?.length ?? 0) - (possible[b]?.length ?? 0));

  for (const index of order) {
    const choices = possible[index] ?? [];
    const fewest = Math.min(...choices.map((answer) => used[answer] ?? 0));
    const answer = pickOne(
      random,
      choices.filter((choice) => used[choice] === fewest),
    );
    plan[index] = answer;
    used[answer] = fewest + 1;
  }
  return plan;
}

/** Picks a card played exactly the planned number of times. */
export const pickCard: CardPicker = ({ dealt, answer }, random) => ({
  kind: 'count',
  card: pickOne(random, facesPlayed(dealt, answer)),
  answer,
});
