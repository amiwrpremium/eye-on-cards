/**
 * Choosing what to ask. Every question's kind and right answer are planned
 * up front, once the shoe is shuffled, so they come out as even as the shoe
 * allows: tapping the same answer every time then scores badly. The cards are
 * picked when each question comes up.
 * @module
 */

import { cardKey, createDeck, type Card, type CardKey } from './cards.ts';
import { pickOne, type Random } from './random.ts';
import {
  RECENT_CARDS_SKIPPED,
  WHICH_CARD_CHOICES,
  isAnswerChoice,
  type DeckCount,
  type QuestionMix,
} from './rules.ts';
import { shuffle } from './shuffle.ts';

/** Which of four cards has been played the most, or hasn't been played yet. */
export const WHICH_KINDS = ['most', 'unplayed'] as const;
export type WhichKind = (typeof WHICH_KINDS)[number];
export type QuestionKind = 'count' | WhichKind;

/** "How many times has this card been played?" */
export interface CountQuestion {
  readonly kind: 'count';
  readonly card: Card;
  /** How many times the card has been played so far: the right answer. */
  readonly answer: number;
}

/** "Which of these cards has been played the most?" or "… hasn't been played yet?" */
export interface WhichQuestion {
  readonly kind: WhichKind;
  /** The right card, also at `cards[answer]`. */
  readonly card: Card;
  /** The cards to choose from, in the order shown. */
  readonly cards: readonly Card[];
  /** How many times each of `cards` has been played so far. */
  readonly counts: readonly number[];
  /** Where the right card is in `cards`: the right answer. */
  readonly answer: number;
}

export type Question = CountQuestion | WhichQuestion;

/** A question as planned when the round starts: its kind and right answer, but no cards yet. */
export interface PlannedQuestion {
  readonly kind: QuestionKind;
  /** Times played for a count question; the right card's place, 0–3, for a which-card one. */
  readonly answer: number;
}

export interface QuestionRequest extends PlannedQuestion {
  /** Cards dealt so far, oldest first. */
  readonly dealt: readonly Card[];
}

/** Picks the cards to ask about, given the planned question. Swappable in tests. */
export type QuestionPicker = (request: QuestionRequest, random: Random) => Question;

const ALL_FACES = createDeck();

/** Places a which-card question can put the right card in. */
const PLACES: readonly number[] = Array.from({ length: WHICH_CARD_CHOICES }, (_, index) => index);

/** How many answers a question offers. A blind tap is right one time in this many. */
export function choiceCount(kind: QuestionKind, decks: DeckCount): number {
  return kind === 'count' ? answerOptions(decks).length : WHICH_CARD_CHOICES;
}

/** Whether `given` is one of the question's answers: a count, or the place of a card. */
export function isAnswerFor(question: Question, given: number, decks: DeckCount): boolean {
  if (question.kind === 'count') {
    return isAnswerChoice(given, decks);
  }
  return Number.isSafeInteger(given) && given >= 0 && given < question.cards.length;
}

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

interface FaceCount {
  readonly card: Card;
  /** Times played so far. */
  readonly count: number;
}

/** Every face that may be asked about, with its count: all but the most recent cards. */
function facesToAskAbout(dealt: readonly Card[]): FaceCount[] {
  const counts = countFaces(dealt);
  const recent = new Set(dealt.slice(-RECENT_CARDS_SKIPPED).map((card) => cardKey(card)));
  return ALL_FACES.filter((face) => !recent.has(cardKey(face))).map((card) => ({
    card,
    count: counts.get(cardKey(card)) ?? 0,
  }));
}

/** Faces played exactly `answer` times, leaving out the most recent cards. */
function facesPlayed(dealt: readonly Card[], answer: number): Card[] {
  return facesToAskAbout(dealt)
    .filter((face) => face.count === answer)
    .map((face) => face.card);
}

/** Answers that some card could have after `dealt`. */
export function possibleAnswers(dealt: readonly Card[], decks: DeckCount): number[] {
  const counts = new Set(facesToAskAbout(dealt).map((face) => face.count));
  return answerOptions(decks).filter((answer) => counts.has(answer));
}

/** Wrong cards to set beside `right`: played fewer times for "most", played at all for "unplayed". */
function wrongChoices(kind: WhichKind, right: FaceCount, faces: readonly FaceCount[]): FaceCount[] {
  return faces.filter((face) =>
    kind === 'most' ? face.count < right.count : right.count === 0 && face.count > 0,
  );
}

/** Faces that can be the right card: each has enough wrong cards to go with it. */
function rightChoices(kind: WhichKind, faces: readonly FaceCount[]): FaceCount[] {
  return faces.filter((face) => wrongChoices(kind, face, faces).length >= WHICH_CARD_CHOICES - 1);
}

/** Which-card questions that can be asked after `dealt`. */
export function possibleWhichKinds(dealt: readonly Card[]): WhichKind[] {
  const faces = facesToAskAbout(dealt);
  return WHICH_KINDS.filter((kind) => rightChoices(kind, faces).length > 0);
}

export interface PlanRequest {
  readonly shoe: readonly Card[];
  /** Cards dealt before each question. */
  readonly schedule: readonly number[];
  readonly decks: DeckCount;
  readonly questionMix: QuestionMix;
}

/**
 * Gives each of `slots` one of its `choices`, using every value as evenly as
 * the slots allow. Slots with the fewest choices are filled first; each takes
 * its choice used least so far, at random among ties. Equal slots are visited
 * in random order, so the sequence can't be guessed from the values already
 * shown.
 */
function spreadEvenly<T>(
  slots: readonly number[],
  choices: readonly (readonly T[])[],
  random: Random,
): ReadonlyMap<number, T> {
  const used = new Map<T, number>();
  const picks = new Map<number, T>();
  const order = shuffle(slots, random).toSorted(
    (a, b) => (choices[a]?.length ?? 0) - (choices[b]?.length ?? 0),
  );
  for (const slot of order) {
    const options = choices[slot] ?? [];
    const fewest = Math.min(...options.map((option) => used.get(option) ?? 0));
    const pick = pickOne(
      random,
      options.filter((option) => (used.get(option) ?? 0) === fewest),
    );
    picks.set(slot, pick);
    used.set(pick, fewest + 1);
  }
  return picks;
}

const COUNT_ONLY = ['count'] as const;
const COUNT_OR_WHICH = ['count', 'which'] as const;

/**
 * Plans the kind of every question. A mixed round asks counts and which-card
 * questions about equally often, and "most" and "unplayed" about equally
 * often, wherever the cards dealt by then allow them.
 */
function planKinds(
  dealtAt: readonly (readonly Card[])[],
  mix: QuestionMix,
  random: Random,
): QuestionKind[] {
  const slots = dealtAt.map((_, index) => index);
  if (mix === 'counts') {
    return slots.map(() => 'count');
  }
  const whichKinds = dealtAt.map((dealt) => possibleWhichKinds(dealt));
  const families = spreadEvenly(
    slots,
    whichKinds.map((kinds) => (kinds.length > 0 ? COUNT_OR_WHICH : COUNT_ONLY)),
    random,
  );
  const whichSlots = slots.filter((slot) => families.get(slot) === 'which');
  const kinds = spreadEvenly(whichSlots, whichKinds, random);
  return slots.map((slot) => kinds.get(slot) ?? 'count');
}

/**
 * Plans every question: its kind and right answer. Count answers are spread
 * over the counts each question could have, so one deck comes out within one
 * of half and half; the right card of which-card questions is spread over the
 * four places.
 */
export function planAnswers(
  { shoe, schedule, decks, questionMix }: PlanRequest,
  random: Random,
): PlannedQuestion[] {
  const dealtAt = schedule.map((position) => shoe.slice(0, position));
  const kinds = planKinds(dealtAt, questionMix, random);
  const choices = kinds.map((kind, index) =>
    kind === 'count' ? possibleAnswers(dealtAt[index] ?? [], decks) : PLACES,
  );
  const slots = kinds.map((_, index) => index);
  const counts = spreadEvenly(
    slots.filter((slot) => kinds[slot] === 'count'),
    choices,
    random,
  );
  const places = spreadEvenly(
    slots.filter((slot) => kinds[slot] !== 'count'),
    choices,
    random,
  );
  return kinds.map((kind, index) => ({
    kind,
    answer: (kind === 'count' ? counts : places).get(index) ?? 0,
  }));
}

/** Picks a card played exactly the planned number of times. */
export function pickCard(
  { dealt, answer }: Pick<QuestionRequest, 'dealt' | 'answer'>,
  random: Random,
): CountQuestion {
  return { kind: 'count', card: pickOne(random, facesPlayed(dealt, answer)), answer };
}

/** Picks a right card and three wrong ones, with the right card at the planned place. */
export function pickChoices(
  kind: WhichKind,
  { dealt, answer }: Pick<QuestionRequest, 'dealt' | 'answer'>,
  random: Random,
): WhichQuestion {
  if (!PLACES.includes(answer)) {
    throw new RangeError(`No place ${answer} among ${WHICH_CARD_CHOICES} cards`);
  }
  const faces = facesToAskAbout(dealt);
  const right = pickOne(random, rightChoices(kind, faces));
  const wrong = shuffle(wrongChoices(kind, right, faces), random).slice(0, WHICH_CARD_CHOICES - 1);
  const choices = wrong.toSpliced(answer, 0, right);
  return {
    kind,
    card: right.card,
    cards: choices.map((choice) => choice.card),
    counts: choices.map((choice) => choice.count),
    answer,
  };
}

/** Picks the cards for a planned question of any kind. */
export const pickQuestion: QuestionPicker = (request, random) =>
  request.kind === 'count' ? pickCard(request, random) : pickChoices(request.kind, request, random);
