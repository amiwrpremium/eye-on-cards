import { cardName, type Card } from '../domain/cards.ts';
import type { Question, QuestionKind, WhichQuestion } from '../domain/questions.ts';
import { timesLabel } from './format.ts';

const PROMPTS: Readonly<Record<QuestionKind, string>> = {
  count: 'How many times has this card been played?',
  most: 'Which of these cards has been played the most?',
  unplayed: "Which of these cards hasn't been played yet?",
};

/** The question as the player reads it. */
export function promptText(kind: QuestionKind): string {
  return PROMPTS[kind];
}

const CARD_LIST = new Intl.ListFormat('en', { type: 'disjunction' });

/** "7 of hearts, Queen of spades, 2 of clubs, or Ace of diamonds" */
export function cardList(cards: readonly Card[]): string {
  return CARD_LIST.format(cards.map((card) => cardName(card)));
}

/** "2 times": how often the card at `place` had been played. */
export function timesAt(question: WhichQuestion, place: number): string {
  return timesLabel(question.counts[place] ?? 0);
}

/** The right answer in a sentence: "It was played 2 times." */
export function truthText(question: Question): string {
  switch (question.kind) {
    case 'count': {
      return `It was played ${timesLabel(question.answer)}.`;
    }
    case 'most': {
      return `The ${cardName(question.card)} was played the most, ${timesAt(question, question.answer)}.`;
    }
    case 'unplayed': {
      return `The ${cardName(question.card)} hadn't been played.`;
    }
  }
}

/** The player's answer: "You said 1" or "You picked the 7 of hearts, played 1 time". */
export function givenText(question: Question, given: number): string {
  if (question.kind === 'count') {
    return `You said ${given}`;
  }
  const card = question.cards[given];
  const name = card === undefined ? 'a card' : `the ${cardName(card)}`;
  return `You picked ${name}, played ${timesAt(question, given)}`;
}
