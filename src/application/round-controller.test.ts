import { describe, expect, test } from 'bun:test';

import { ManualScheduler, RecordingHaptics, RecordingSound } from '../../test/support/fakes.ts';
import { mulberry32 } from '../domain/random.ts';
import { trueAnswer } from '../../test/support/oracle.ts';
import type { RoundState } from '../domain/round.ts';
import {
  CARD_DISPLAY_MS,
  CARD_GAP_MS,
  FEEDBACK_MS,
  SHUFFLE_MS,
  type RoundConfig,
} from '../domain/rules.ts';
import {
  RoundController,
  WRONG_ANSWER_VIBRATION,
  type FeedbackOptions,
  type RoundSnapshot,
} from './round-controller.ts';

const CONFIG: RoundConfig = {
  decks: 1,
  depth: 100,
  cardMs: 1500,
  answerMs: 5000,
  firstQuestion: 8,
  minGap: 3,
  maxGap: 5,
  questionMix: 'counts',
};
const DISPLAY = CARD_DISPLAY_MS.normal;
/** Time from the start until the eighth card's display ends and the first question opens. */
/** Time from the first card until the eighth card's display ends and the first question opens. */
const FIRST_QUESTION_AT = 8 * DISPLAY + 7 * CARD_GAP_MS;

const ALL_ON: FeedbackOptions = { sound: true, vibrate: true };

function setup({
  config = CONFIG,
  feedback = ALL_ON,
}: { config?: RoundConfig; feedback?: FeedbackOptions } = {}): {
  controller: RoundController;
  scheduler: ManualScheduler;
  sound: RecordingSound;
  haptics: RecordingHaptics;
} {
  const scheduler = new ManualScheduler();
  const sound = new RecordingSound();
  const haptics = new RecordingHaptics();
  const controller = new RoundController({
    config,
    random: mulberry32(42),
    scheduler,
    sound,
    haptics,
    feedback: () => feedback,
  });
  return { controller, scheduler, sound, haptics };
}

function questionOf(controller: RoundController): Extract<RoundState, { phase: 'asking' }> {
  const { state } = controller.snapshot;
  if (state.phase !== 'asking') {
    throw new Error(`expected a question, got ${state.phase}`);
  }
  return state;
}

function wrongAnswerFor(state: Extract<RoundState, { phase: 'asking' }>): number {
  return state.question.answer === 0 ? 1 : 0;
}

describe('RoundController', () => {
  test('waits for start before dealing', () => {
    const { controller, scheduler } = setup();
    expect(controller.snapshot.state.phase).toBe('ready');
    expect(controller.snapshot.timing).toEqual({ startedAt: 0, durationMs: null });
    scheduler.advance(10_000);
    expect(controller.snapshot.state.dealt).toBe(0);
  });

  test('shuffles with a riffle sound before the first card', () => {
    const { controller, scheduler, sound } = setup();
    controller.start();
    expect(controller.snapshot.state.phase).toBe('shuffling');
    expect(controller.snapshot.timing).toEqual({ startedAt: 0, durationMs: SHUFFLE_MS });
    expect(sound.played).toEqual(['shuffle']);
    scheduler.advance(SHUFFLE_MS - 1);
    expect(controller.snapshot.state.dealt).toBe(0);
    scheduler.advance(1);
    expect(controller.snapshot.state.dealt).toBe(1);
  });

  test('can be stopped while shuffling', () => {
    const { controller, scheduler } = setup();
    controller.start();
    controller.stop();
    scheduler.advance(SHUFFLE_MS);
    expect(controller.snapshot.state.phase).toBe('stopped');
    expect(controller.snapshot.state.dealt).toBe(0);
  });

  test('shows each card for the speed, then a short blank gap', () => {
    const { controller, scheduler, sound } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    expect(controller.snapshot.state.phase).toBe('showing');
    expect(controller.snapshot.timing).toEqual({ startedAt: SHUFFLE_MS, durationMs: DISPLAY });
    expect(sound.played).toEqual(['shuffle', 'deal']);

    scheduler.advance(DISPLAY - 1);
    expect(controller.snapshot.state.phase).toBe('showing');
    scheduler.advance(1);
    expect(controller.snapshot.state.phase).toBe('gap');
    expect(controller.snapshot.timing).toEqual({
      startedAt: SHUFFLE_MS + DISPLAY,
      durationMs: CARD_GAP_MS,
    });

    scheduler.advance(CARD_GAP_MS);
    expect(controller.snapshot.state.dealt).toBe(2);
    expect(sound.played).toEqual(['shuffle', 'deal', 'deal']);
  });

  test.each([
    ['slow', CARD_DISPLAY_MS.slow],
    ['fast', CARD_DISPLAY_MS.fast],
    ['custom', 1300],
  ] as const)('shows each card for the %s card time', (_name, display) => {
    const { controller, scheduler } = setup({ config: { ...CONFIG, cardMs: display } });
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    expect(controller.snapshot.timing.durationMs).toBe(display);
  });

  test('ignores start once the round has begun, even between cards', () => {
    const { controller, scheduler } = setup();
    controller.start();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    expect(controller.snapshot.state.dealt).toBe(1);
    scheduler.advance(DISPLAY);
    expect(controller.snapshot.state.phase).toBe('gap');
    controller.start();
    expect(controller.snapshot.state.phase).toBe('gap');
  });

  test('keeps the same snapshot until something changes', () => {
    const { controller } = setup();
    expect(controller.snapshot).toBe(controller.snapshot);
  });

  test('counts an answer at the time limit as no answer', () => {
    const { controller, scheduler } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    // The click is handled before the timeout task that is due at the same moment.
    scheduler.jump(CONFIG.answerMs);
    controller.answer(0);
    expect(controller.snapshot.state.answers[0]?.given).toBeNull();
  });

  test("waits only the round's own answer time", () => {
    const { controller, scheduler } = setup({ config: { ...CONFIG, answerMs: 3000 } });
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    expect(controller.snapshot.timing.durationMs).toBe(3000);
    scheduler.advance(3000);
    expect(controller.snapshot.state.phase).toBe('feedback');
    expect(controller.snapshot.state.answers[0]?.given).toBeNull();
  });

  test('asks after the eighth card and records the answer time', () => {
    const { controller, scheduler, sound, haptics } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    const question = questionOf(controller);
    expect(controller.snapshot.timing.durationMs).toBe(CONFIG.answerMs);

    scheduler.advance(2100);
    controller.answer(trueAnswer(question, question.question));
    const { state, timing } = controller.snapshot;
    expect(state.phase).toBe('feedback');
    expect(state.answers[0]?.answerMs).toBe(2100);
    expect(timing.durationMs).toBe(FEEDBACK_MS.correct);
    expect(sound.played.at(-1)).toBe('correct');
    expect(haptics.patterns).toEqual([]);
  });

  test('plays the wrong sound and vibrates on a wrong answer', () => {
    const { controller, scheduler, sound, haptics } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    controller.answer(wrongAnswerFor(questionOf(controller)));
    expect(sound.played.at(-1)).toBe('wrong');
    expect(haptics.patterns).toEqual([WRONG_ANSWER_VIBRATION]);
    expect(controller.snapshot.timing.durationMs).toBe(FEEDBACK_MS.wrong);
  });

  test('counts running out of time as wrong', () => {
    const { controller, scheduler, sound } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT + CONFIG.answerMs);
    const { state } = controller.snapshot;
    expect(state.phase).toBe('feedback');
    expect(state.answers[0]?.given).toBeNull();
    expect(sound.played.at(-1)).toBe('wrong');
  });

  test('moves on after the feedback, or straight away when asked', () => {
    const { controller, scheduler } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    controller.answer(0);
    controller.continueNow();
    expect(controller.snapshot.state.phase).toBe('gap');
    scheduler.advance(CARD_GAP_MS);
    expect(controller.snapshot.state.dealt).toBe(9);
  });

  test('stays quiet and still when sound and vibration are off', () => {
    const { controller, scheduler, sound, haptics } = setup({
      feedback: { sound: false, vibrate: false },
    });
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(FIRST_QUESTION_AT);
    controller.answer(wrongAnswerFor(questionOf(controller)));
    expect(sound.played).toEqual([]);
    expect(haptics.patterns).toEqual([]);
  });

  test('stops the round and cancels the pending timer', () => {
    const { controller, scheduler } = setup();
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    controller.stop();
    expect(controller.snapshot.state.phase).toBe('stopped');
    expect(scheduler.pending).toBe(0);
    scheduler.advance(60_000);
    expect(controller.snapshot.state.dealt).toBe(1);
  });

  test('tells listeners about every change until they unsubscribe', () => {
    const { controller, scheduler } = setup();
    const phases: string[] = [];
    const unsubscribe = controller.subscribe((snapshot) => {
      phases.push(snapshot.state.phase);
    });
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(DISPLAY);
    unsubscribe();
    scheduler.advance(CARD_GAP_MS);
    expect(phases).toEqual(['shuffling', 'showing', 'gap']);
  });

  test('dispose cancels timers and drops listeners', () => {
    const { controller, scheduler } = setup();
    const seen: RoundSnapshot[] = [];
    controller.subscribe((snapshot) => {
      seen.push(snapshot);
    });
    controller.start();
    controller.dispose();
    expect(scheduler.pending).toBe(0);
    scheduler.advance(60_000);
    expect(seen.map((snapshot) => snapshot.state.phase)).toEqual(['shuffling']);
  });

  test.each(['counts', 'mixed'] as const)('plays a whole round to the end, %s', (questionMix) => {
    const { controller, scheduler } = setup({
      config: {
        decks: 2,
        depth: 100,
        cardMs: 800,
        answerMs: 5000,
        firstQuestion: 8,
        minGap: 3,
        maxGap: 5,
        questionMix,
      },
    });
    controller.subscribe(({ state }) => {
      if (state.phase === 'asking') {
        controller.answer(trueAnswer(state, state.question));
      }
    });
    controller.start();
    scheduler.advance(SHUFFLE_MS);
    scheduler.advance(10 * 60_000);
    const { state, timing } = controller.snapshot;
    expect(state.phase).toBe('finished');
    expect(state.dealt).toBe(104);
    expect(state.answers.every((entry) => entry.given === entry.question.answer)).toBe(true);
    expect(timing.durationMs).toBeNull();
    expect(scheduler.pending).toBe(0);
  });
});
