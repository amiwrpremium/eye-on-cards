import { describe, expect, test } from 'bun:test';

import { trueAnswer } from '../../test/support/oracle.ts';

import type { Card } from './cards.ts';
import type { QuestionPicker } from './questions.ts';
import { mulberry32, type Random } from './random.ts';
import {
  answer,
  beginShuffle,
  continueRound,
  correctCount,
  currentCard,
  dealNext,
  endCard,
  isCorrect,
  isOver,
  startRound,
  stopRound,
  expireQuestion,
  type RoundState,
} from './round.ts';
import { DECK_COUNTS, type RoundConfig } from './rules.ts';

const ONE_DECK: RoundConfig = {
  decks: 1,
  depth: 100,
  cardMs: 1500,
  answerMs: 5000,
  firstQuestion: 8,
  minGap: 3,
  maxGap: 5,
  questionMix: 'counts',
};
const MIXED: RoundConfig = { ...ONE_DECK, questionMix: 'mixed' };
const ACE: Card = { rank: 'A', suit: 'spades' };
const fixedPicker: QuestionPicker = () => ({ kind: 'count', card: ACE, answer: 0 });

/** Deals until the first question, answering nothing. */
function untilQuestion(state: RoundState): RoundState {
  const random = mulberry32(1);
  let next = state;
  while (next.phase !== 'asking') {
    next = next.phase === 'showing' ? endCard(next, random) : dealNext(next);
  }
  return next;
}

type Responder = (state: Extract<RoundState, { phase: 'asking' }>) => number | null;

function step(state: RoundState, random: Random, respond: Responder): RoundState {
  switch (state.phase) {
    case 'ready':
    case 'shuffling':
    case 'gap': {
      return dealNext(state);
    }
    case 'showing': {
      return endCard(state, random);
    }
    case 'asking': {
      const given = respond(state);
      return given === null ? expireQuestion(state) : answer(state, given, 1000);
    }
    case 'feedback': {
      return continueRound(state);
    }
    case 'finished':
    case 'stopped': {
      return state;
    }
  }
}

/** Plays a whole round. `respond` returns the answer to give, or null to let time run out. */
function playThrough(config: RoundConfig, seed: number, respond: Responder): RoundState {
  const random = mulberry32(seed);
  let state = startRound(config, random);
  let steps = 0;
  while (!isOver(state)) {
    steps += 1;
    if (steps > 10_000) {
      throw new Error('Round did not finish');
    }
    state = step(state, random, respond);
  }
  return state;
}

describe('startRound', () => {
  test('shuffles the shoe and plans questions without dealing', () => {
    const state = startRound(
      {
        decks: 2,
        depth: 100,
        cardMs: 800,
        answerMs: 5000,
        firstQuestion: 8,
        minGap: 3,
        maxGap: 5,
        questionMix: 'counts',
      },
      mulberry32(1),
    );
    expect(state.phase).toBe('ready');
    expect(state.shoe).toHaveLength(104);
    expect(state.schedule[0]).toBe(8);
    expect(state.plan).toHaveLength(state.schedule.length);
    expect(state.dealt).toBe(0);
    expect(state.answers).toEqual([]);
    expect(currentCard(state)).toBeNull();
  });
});

describe('beginShuffle', () => {
  test('shuffles before the first card, then deals', () => {
    const shuffling = beginShuffle(startRound(ONE_DECK, mulberry32(1)));
    expect(shuffling.phase).toBe('shuffling');
    expect(shuffling.dealt).toBe(0);
    expect(beginShuffle(shuffling)).toBe(shuffling);
    expect(dealNext(shuffling).phase).toBe('showing');
  });

  test('can stop while shuffling', () => {
    expect(stopRound(beginShuffle(startRound(ONE_DECK, mulberry32(1)))).phase).toBe('stopped');
  });
});

describe('dealing', () => {
  test('shows cards from the top of the shoe in order', () => {
    const random = mulberry32(2);
    let state = startRound(ONE_DECK, random);
    state = dealNext(state);
    expect(state.phase).toBe('showing');
    expect(currentCard(state)).toEqual(state.shoe[0]!);

    state = endCard(state, random);
    expect(state.phase).toBe('gap');
    expect(currentCard(state)).toBeNull();

    state = dealNext(state);
    expect(currentCard(state)).toEqual(state.shoe[1]!);
    expect(state.dealt).toBe(2);
  });

  test('ignores a second deal while a card is showing', () => {
    const state = dealNext(startRound(ONE_DECK, mulberry32(1)));
    expect(dealNext(state)).toBe(state);
  });

  test('ignores endCard when no card is showing', () => {
    const state = startRound(ONE_DECK, mulberry32(1));
    expect(endCard(state, mulberry32(1))).toBe(state);
  });

  test('asks the first question after the eighth card', () => {
    const state = untilQuestion(startRound(ONE_DECK, mulberry32(3)));
    expect(state.dealt).toBe(8);
    expect(state.phase).toBe('asking');
  });

  test('uses the given question picker', () => {
    let state = startRound(ONE_DECK, mulberry32(4));
    for (let index = 0; index < 8; index += 1) {
      state = dealNext(state);
      state = endCard(state, mulberry32(1), fixedPicker);
    }
    expect(state.phase).toBe('asking');
    expect(state.phase === 'asking' && state.question).toEqual({
      kind: 'count',
      card: ACE,
      answer: 0,
    });
  });
});

describe('answering', () => {
  test('records a right answer', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(5)));
    if (asking.phase !== 'asking') {
      throw new Error('expected a question');
    }
    const state = answer(asking, asking.question.answer, 1234);
    expect(state.phase).toBe('feedback');
    expect(state.answers).toEqual([
      {
        position: 8,
        question: asking.question,
        given: asking.question.answer,
        answerMs: 1234,
      },
    ]);
    expect(state.phase === 'feedback' && isCorrect(state.record)).toBe(true);
    expect(correctCount(state)).toBe(1);
  });

  test('records a wrong answer', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(6)));
    if (asking.phase !== 'asking') {
      throw new Error('expected a question');
    }
    const wrong = asking.question.answer === 0 ? 1 : 0;
    const state = answer(asking, wrong, 800);
    expect(state.answers[0]?.given).toBe(wrong);
    expect(correctCount(state)).toBe(0);
  });

  test('treats an answer that arrives after the time limit as no answer', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(6)));
    const state = answer(asking, 0, ONE_DECK.answerMs);
    expect(state.answers[0]).toMatchObject({ given: null, answerMs: null });
  });

  test("times answers against the round's own answer time", () => {
    const config = { ...ONE_DECK, answerMs: 3000 };
    const asking = untilQuestion(startRound(config, mulberry32(6)));
    expect(answer(asking, 0, 2999).answers[0]?.answerMs).toBe(2999);
    expect(answer(asking, 0, 3000).answers[0]).toMatchObject({ given: null, answerMs: null });
  });

  test('asks for the planned answer', () => {
    const start = startRound(ONE_DECK, mulberry32(13));
    const asking = untilQuestion(start);
    expect(asking.phase === 'asking' && asking.question).toMatchObject(start.plan[0]!);
  });

  test('clamps a negative answer time to zero', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(6)));
    expect(answer(asking, 0, -50).answers[0]?.answerMs).toBe(0);
  });

  test.each([-1, 5, 0.5, NaN])('ignores the answer %p', (given) => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(7)));
    expect(answer(asking, given, 100)).toBe(asking);
  });

  test('takes the place of a card for a which-card question, 0 to 3', () => {
    const start = startRound(MIXED, mulberry32(7));
    const asking = untilQuestion({ ...start, plan: [{ kind: 'most', answer: 2 }] });
    if (asking.phase !== 'asking' || asking.question.kind === 'count') {
      throw new Error('expected a which-card question');
    }
    expect(asking.question.cards).toHaveLength(4);
    expect(trueAnswer(asking, asking.question)).toBe(2);
    expect(answer(asking, 4, 100)).toBe(asking);
    const state = answer(asking, 2, 100);
    expect(state.phase === 'feedback' && isCorrect(state.record)).toBe(true);
  });

  test('ignores answers when no question is open', () => {
    const state = startRound(ONE_DECK, mulberry32(7));
    expect(answer(state, 0, 100)).toBe(state);
    expect(expireQuestion(state)).toBe(state);
  });

  test('counts running out of time as wrong', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(8)));
    const state = expireQuestion(asking);
    expect(state.phase).toBe('feedback');
    expect(state.answers[0]).toMatchObject({ given: null, answerMs: null });
    expect(correctCount(state)).toBe(0);
  });

  test('ignores a second answer during feedback', () => {
    const feedback = answer(untilQuestion(startRound(ONE_DECK, mulberry32(9))), 0, 100);
    expect(answer(feedback, 1, 100)).toBe(feedback);
  });

  test('continues to the gap after feedback', () => {
    const feedback = expireQuestion(untilQuestion(startRound(ONE_DECK, mulberry32(10))));
    const state = continueRound(feedback);
    expect(state.phase).toBe('gap');
    expect(state.answers).toHaveLength(1);
    expect(continueRound(state)).toBe(state);
  });
});

describe('a whole round', () => {
  test.each(DECK_COUNTS)('with %p decks deals every card and asks every question', (decks) => {
    const state = playThrough({ ...ONE_DECK, decks }, decks * 7, (asking) => {
      return trueAnswer(asking, asking.question);
    });
    expect(state.phase).toBe('finished');
    expect(state.dealt).toBe(52 * decks);
    expect(state.answers).toHaveLength(state.schedule.length);
    expect(state.answers.map((entry) => entry.position)).toEqual([...state.schedule]);
    expect(correctCount(state)).toBe(state.schedule.length);
  });

  test.each([
    [1, 75, 39],
    [2, 50, 52],
    [8, 25, 104],
  ])('with %p decks at %p% deals only %p cards and asks within them', (decks, depth, cards) => {
    const state = playThrough({ ...MIXED, decks, depth }, decks + depth, (asking) => {
      return trueAnswer(asking, asking.question);
    });
    expect(state.phase).toBe('finished');
    expect(state.shoe).toHaveLength(cards);
    expect(state.dealt).toBe(cards);
    expect(state.schedule.every((position) => position <= cards)).toBe(true);
    expect(state.answers).toHaveLength(state.schedule.length);
    expect(correctCount(state)).toBe(state.schedule.length);
  });

  test.each(DECK_COUNTS)('with %p decks mixes counts with which-card questions', (decks) => {
    const state = playThrough({ ...MIXED, decks }, decks * 11, (asking) => {
      return trueAnswer(asking, asking.question);
    });
    expect(state.phase).toBe('finished');
    expect(state.answers).toHaveLength(state.schedule.length);
    expect(correctCount(state)).toBe(state.schedule.length);
    const kinds = new Set(state.answers.map((entry) => entry.question.kind));
    expect(kinds).toEqual(new Set(['count', 'most', 'unplayed']));
  });

  test('finishes after a question on the last card', () => {
    const random = mulberry32(1);
    let state: RoundState = {
      ...startRound(ONE_DECK, random),
      schedule: [52],
      plan: [{ kind: 'count', answer: 1 }],
    };
    while (state.dealt < 52) {
      state = endCard(dealNext(state), random);
    }
    expect(state.phase).toBe('asking');
    state = continueRound(expireQuestion(state));
    expect(state.phase).toBe('finished');
  });

  test('scores zero when time always runs out', () => {
    const state = playThrough(ONE_DECK, 3, () => null);
    expect(correctCount(state)).toBe(0);
    expect(state.answers.every((entry) => entry.given === null)).toBe(true);
  });
});

describe('stopRound', () => {
  test('stops a round in progress and keeps what happened', () => {
    const asking = untilQuestion(startRound(ONE_DECK, mulberry32(11)));
    const state = stopRound(asking);
    expect(state.phase).toBe('stopped');
    expect(state.dealt).toBe(8);
    expect(isOver(state)).toBe(true);
    expect(dealNext(state)).toBe(state);
    expect(stopRound(state)).toBe(state);
  });

  test('does nothing to a finished round', () => {
    const finished = playThrough(ONE_DECK, 4, () => 0);
    expect(stopRound(finished)).toBe(finished);
  });

  test('can stop before the first card', () => {
    expect(stopRound(startRound(ONE_DECK, mulberry32(1))).phase).toBe('stopped');
  });
});
