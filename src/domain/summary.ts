import { isCorrect, type AnswerRecord, type RoundState } from './round.ts';
import type { RoundConfig } from './rules.ts';

export interface RoundSummary {
  readonly config: RoundConfig;
  readonly questions: number;
  readonly correct: number;
  /** Right answers as a whole percentage, 0–100. */
  readonly percent: number;
  /** Answered lower than the true count. */
  readonly saidTooFew: number;
  /** Answered higher than the true count. */
  readonly saidTooMany: number;
  /** Picked the wrong one of four cards. */
  readonly pickedWrongCard: number;
  /** Time ran out. */
  readonly missed: number;
  /** Mean time to answer, over answered questions only. */
  readonly averageAnswerMs: number | null;
  readonly mistakes: readonly AnswerRecord[];
}

export function percentOf(part: number, whole: number): number {
  // Multiply first: (23 / 40) * 100 is 57.4999… in floating point and would round down.
  return whole === 0 ? 0 : Math.round((part * 100) / whole);
}

export function summarize(state: Pick<RoundState, 'config' | 'answers'>): RoundSummary {
  const { answers } = state;
  const correct = answers.filter((entry) => isCorrect(entry)).length;
  const answered = answers.filter((entry) => entry.given !== null);
  const counts = answered.filter((entry) => entry.question.kind === 'count');
  const times = answered.map((entry) => entry.answerMs ?? 0);
  const totalTime = times.reduce((sum, time) => sum + time, 0);

  return {
    config: state.config,
    questions: answers.length,
    correct,
    percent: percentOf(correct, answers.length),
    saidTooFew: counts.filter((entry) => (entry.given ?? 0) < entry.question.answer).length,
    saidTooMany: counts.filter((entry) => (entry.given ?? 0) > entry.question.answer).length,
    pickedWrongCard: answered.filter(
      (entry) => entry.question.kind !== 'count' && !isCorrect(entry),
    ).length,
    missed: answers.length - answered.length,
    averageAnswerMs: times.length === 0 ? null : Math.round(totalTime / times.length),
    mistakes: answers.filter((entry) => !isCorrect(entry)),
  };
}
