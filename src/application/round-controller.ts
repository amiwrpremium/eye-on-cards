/**
 * Runs a round in real time. The domain state machine decides what happens;
 * this facade decides when, plays sounds and tells the UI about each change.
 * @module
 */

import { pickQuestion, type QuestionPicker } from '../domain/questions.ts';
import type { Random } from '../domain/random.ts';
import {
  answer,
  continueRound,
  dealNext,
  endCard,
  expireQuestion,
  isCorrect,
  startRound,
  stopRound,
  type RoundState,
} from '../domain/round.ts';
import {
  ANSWER_TIME_MS,
  CARD_DISPLAY_MS,
  CARD_GAP_MS,
  FEEDBACK_MS,
  type RoundConfig,
} from '../domain/rules.ts';
import type { Cancel, Haptics, Scheduler, SoundPlayer } from './ports.ts';

/** When the current phase began and how long it lasts, for progress bars. */
export interface PhaseTiming {
  readonly startedAt: number;
  /** `null` when the phase waits for the player or never ends. */
  readonly durationMs: number | null;
}

export interface RoundSnapshot {
  readonly state: RoundState;
  readonly timing: PhaseTiming;
}

export interface FeedbackOptions {
  readonly sound: boolean;
  readonly vibrate: boolean;
}

export interface RoundControllerOptions {
  readonly config: RoundConfig;
  readonly random: Random;
  readonly scheduler: Scheduler;
  readonly sound: SoundPlayer;
  readonly haptics: Haptics;
  /** Read on every event, so changing a setting applies straight away. */
  readonly feedback: () => FeedbackOptions;
  readonly picker?: QuestionPicker;
}

export type RoundListener = (snapshot: RoundSnapshot) => void;

export const WRONG_ANSWER_VIBRATION = [80, 60, 80] as const;

export class RoundController {
  readonly #options: RoundControllerOptions;
  readonly #listeners = new Set<RoundListener>();
  #state: RoundState;
  #timing: PhaseTiming;
  #cancelTimer: Cancel | null = null;

  constructor(options: RoundControllerOptions) {
    this.#options = options;
    this.#state = startRound(options.config, options.random);
    this.#timing = { startedAt: options.scheduler.now(), durationMs: null };
  }

  #transition(next: RoundState): void {
    if (next === this.#state) {
      return;
    }
    this.#clearTimer();
    this.#state = next;
    this.#timing = {
      startedAt: this.#options.scheduler.now(),
      durationMs: this.#enter(next),
    };
    for (const listener of this.#listeners) {
      listener(this.snapshot);
    }
  }

  /** Side effects of entering a phase. Returns how long the phase lasts. */
  #enter(state: RoundState): number | null {
    if (state.phase === 'ready' || state.phase === 'finished' || state.phase === 'stopped') {
      return null;
    }
    const { random, picker = pickQuestion } = this.#options;
    switch (state.phase) {
      case 'showing': {
        this.#play('deal');
        return this.#after(CARD_DISPLAY_MS[state.config.speed], () =>
          endCard(this.#state, random, picker),
        );
      }
      case 'gap': {
        return this.#after(CARD_GAP_MS, () => dealNext(this.#state));
      }
      case 'asking': {
        return this.#after(ANSWER_TIME_MS, () => expireQuestion(this.#state));
      }
      case 'feedback': {
        const isRight = isCorrect(state.record);
        this.#play(isRight ? 'correct' : 'wrong');
        if (!isRight && this.#options.feedback().vibrate) {
          this.#options.haptics.vibrate(WRONG_ANSWER_VIBRATION);
        }
        return this.#after(isRight ? FEEDBACK_MS.correct : FEEDBACK_MS.wrong, () =>
          continueRound(this.#state),
        );
      }
    }
  }

  #after(ms: number, next: () => RoundState): number {
    this.#cancelTimer = this.#options.scheduler.after(ms, () => {
      this.#cancelTimer = null;
      this.#transition(next());
    });
    return ms;
  }

  #play(sound: 'deal' | 'correct' | 'wrong'): void {
    if (this.#options.feedback().sound) {
      this.#options.sound.play(sound);
    }
  }

  #clearTimer(): void {
    this.#cancelTimer?.();
    this.#cancelTimer = null;
  }

  get snapshot(): RoundSnapshot {
    return { state: this.#state, timing: this.#timing };
  }

  subscribe(listener: RoundListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Deals the first card. */
  start(): void {
    this.#transition(dealNext(this.#state));
  }

  answer(given: number): void {
    const answerMs = this.#options.scheduler.now() - this.#timing.startedAt;
    this.#transition(answer(this.#state, given, answerMs));
  }

  /** Skips the rest of the right/wrong banner. */
  continueNow(): void {
    this.#transition(continueRound(this.#state));
  }

  stop(): void {
    this.#transition(stopRound(this.#state));
  }

  /** Cancels timers and drops listeners. The controller can't be used after. */
  dispose(): void {
    this.#clearTimer();
    this.#listeners.clear();
  }
}
