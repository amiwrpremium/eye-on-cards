/**
 * A round as a state machine. Every transition is a pure function that
 * returns the next state; calling one in the wrong phase returns the state
 * unchanged, so late timers and double taps are harmless.
 *
 * ```text
 * ready ─shuffle─▶ shuffling ─deal─▶ showing ─endCard─▶ gap ─deal─▶ showing …
 *                  │                ▲
 *                  └─endCard─▶ asking ─answer/expireQuestion─▶ feedback ─continue─┘
 * any phase but finished ─stop─▶ stopped;  last card done ─▶ finished
 * ```
 * @module
 */

import type { Card } from './cards.ts';
import {
  isAnswerFor,
  pickQuestion,
  planAnswers,
  type PlannedQuestion,
  type Question,
  type QuestionPicker,
} from './questions.ts';
import type { Random } from './random.ts';
import { cardsDealt, questionSchedule, type RoundConfig } from './rules.ts';
import { planQuestions } from './schedule.ts';
import { createShoe } from './shoe.ts';

export interface AnswerRecord {
  /** Cards dealt when the question was asked. */
  readonly position: number;
  /** What was asked, with its right answer. */
  readonly question: Question;
  /** The player's answer, or `null` if time ran out. */
  readonly given: number | null;
  /** How long the player took, or `null` if time ran out. */
  readonly answerMs: number | null;
}

interface RoundBase {
  readonly config: RoundConfig;
  readonly shoe: readonly Card[];
  /** Positions after which a question is asked. */
  readonly schedule: readonly number[];
  /** The kind and right answer planned for each question in `schedule`. */
  readonly plan: readonly PlannedQuestion[];
  /** Cards dealt so far. */
  readonly dealt: number;
  readonly answers: readonly AnswerRecord[];
}

export type RoundState =
  | (RoundBase & { readonly phase: 'ready' })
  | (RoundBase & { readonly phase: 'shuffling' })
  | (RoundBase & { readonly phase: 'showing' })
  | (RoundBase & { readonly phase: 'gap' })
  | (RoundBase & { readonly phase: 'asking'; readonly question: Question })
  | (RoundBase & {
      readonly phase: 'feedback';
      readonly question: Question;
      readonly record: AnswerRecord;
    })
  | (RoundBase & { readonly phase: 'finished' })
  | (RoundBase & { readonly phase: 'stopped' });

function base(state: RoundState): RoundBase {
  return {
    config: state.config,
    shoe: state.shoe,
    schedule: state.schedule,
    plan: state.plan,
    dealt: state.dealt,
    answers: state.answers,
  };
}

/**
 * Shuffles the shoe, keeps the share of it the round deals, and plans the
 * questions and their answers within those cards. Nothing is dealt yet.
 */
export function startRound(config: RoundConfig, random: Random): RoundState {
  const shoe = createShoe(config.decks, random).slice(0, cardsDealt(config));
  const schedule = planQuestions(shoe.length, random, questionSchedule(config));
  return {
    phase: 'ready',
    config,
    shoe,
    schedule,
    plan: planAnswers(
      { shoe, schedule, decks: config.decks, questionMix: config.questionMix },
      random,
    ),
    dealt: 0,
    answers: [],
  };
}

/** Shows the decks being shuffled before the first card. */
export function beginShuffle(state: RoundState): RoundState {
  return state.phase === 'ready' ? { ...base(state), phase: 'shuffling' } : state;
}

/** Puts the next card on screen. */
export function dealNext(state: RoundState): RoundState {
  if (state.phase !== 'ready' && state.phase !== 'shuffling' && state.phase !== 'gap') {
    return state;
  }
  return { ...base(state), phase: 'showing', dealt: state.dealt + 1 };
}

/** The card's time is up: ask a question if one is due, else pause or finish. */
export function endCard(
  state: RoundState,
  random: Random,
  picker: QuestionPicker = pickQuestion,
): RoundState {
  if (state.phase !== 'showing') {
    return state;
  }
  const planned = state.plan[state.schedule.indexOf(state.dealt)];
  if (planned === undefined) {
    return afterCard(state);
  }
  const question = picker({ ...planned, dealt: state.shoe.slice(0, state.dealt) }, random);
  return { ...base(state), phase: 'asking', question };
}

function afterCard(state: RoundState): RoundState {
  return state.dealt >= state.shoe.length
    ? { ...base(state), phase: 'finished' }
    : { ...base(state), phase: 'gap' };
}

function record(
  state: Extract<RoundState, { phase: 'asking' }>,
  given: number | null,
  answerMs: number | null,
): RoundState {
  const entry: AnswerRecord = {
    position: state.dealt,
    question: state.question,
    given,
    answerMs,
  };
  return {
    ...base(state),
    phase: 'feedback',
    question: state.question,
    record: entry,
    answers: [...state.answers, entry],
  };
}

/**
 * The player's answer: a count, or the place of the card picked. Anything but
 * one of the question's answers is ignored, and an answer that arrives after
 * the time limit counts as no answer.
 */
export function answer(state: RoundState, given: number, answerMs: number): RoundState {
  if (state.phase !== 'asking' || !isAnswerFor(state.question, given, state.config.decks)) {
    return state;
  }
  if (answerMs >= state.config.answerMs) {
    return record(state, null, null);
  }
  return record(state, given, Math.max(0, answerMs));
}

/** Time ran out with no answer. Counts as wrong. */
export function expireQuestion(state: RoundState): RoundState {
  return state.phase === 'asking' ? record(state, null, null) : state;
}

/** Leaves the right/wrong banner and goes on dealing. */
export function continueRound(state: RoundState): RoundState {
  return state.phase === 'feedback' ? afterCard(state) : state;
}

/** Ends the round early. Stopped rounds don't count toward best scores. */
export function stopRound(state: RoundState): RoundState {
  return state.phase === 'finished' || state.phase === 'stopped'
    ? state
    : { ...base(state), phase: 'stopped' };
}

/** The card currently on screen, if any. */
export function currentCard(state: RoundState): Card | null {
  return state.phase === 'showing' ? (state.shoe[state.dealt - 1] ?? null) : null;
}

export function isCorrect(entry: AnswerRecord): boolean {
  return entry.given === entry.question.answer;
}

export function correctCount(state: RoundState): number {
  return state.answers.filter((entry) => isCorrect(entry)).length;
}

export function isOver(state: RoundState): boolean {
  return state.phase === 'finished' || state.phase === 'stopped';
}
