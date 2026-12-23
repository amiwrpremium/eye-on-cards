/**
 * Runs a round in real time. The domain state machine decides what happens;
 * this facade decides when, plays sounds and tells the UI about each change.
 * @module
 */

import type { Random } from '../domain/random.ts';
import {
  answer,
  beginShuffle,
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
  SHUFFLE_MS,
  type RoundConfig,
} from '../domain/rules.ts';
import type { Cancel, Haptics, Scheduler, SoundName, SoundPlayer } from './ports.ts';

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
}

export type RoundListener = (snapshot: RoundSnapshot) => void;

export const WRONG_ANSWER_VIBRATION = [80, 60, 80] as const;

/** Sounds for entering a phase; feedback picks its own. */
const PHASE_SOUNDS: Partial<Record<RoundState['phase'], SoundName>> = {
  shuffling: 'shuffle',
  showing: 'deal',
};

export class RoundController {
  readonly #options: RoundControllerOptions;
  readonly #listeners = new Set<RoundListener>();
  #snapshot: RoundSnapshot;
  #cancelTimer: Cancel | null = null;

  constructor(options: RoundControllerOptions) {
    this.#options = options;
    this.#snapshot = {
      state: startRound(options.config, options.random),
      timing: { startedAt: options.scheduler.now(), durationMs: null },
    };
  }

  #transition(next: RoundState): void {
    if (next === this.#snapshot.state) {
      return;
    }
    this.#clearTimer();
    // Schedule the next step before any sound or vibration, so a failing
    // device can never leave the round without a timer.
    const durationMs = this.#schedule(next);
    this.#snapshot = {
      state: next,
      timing: { startedAt: this.#options.scheduler.now(), durationMs },
    };
    this.#announce(next);
    for (const listener of this.#listeners) {
      listener(this.#snapshot);
    }
  }

  /** Starts the timer that ends the phase. Returns how long the phase lasts. */
  #schedule(state: RoundState): number | null {
    if (state.phase === 'ready' || state.phase === 'finished' || state.phase === 'stopped') {
      return null;
    }
    switch (state.phase) {
      case 'shuffling': {
        return this.#after(SHUFFLE_MS, () => dealNext(this.#snapshot.state));
      }
      case 'showing': {
        return this.#after(CARD_DISPLAY_MS[state.config.speed], () =>
          endCard(this.#snapshot.state, this.#options.random),
        );
      }
      case 'gap': {
        return this.#after(CARD_GAP_MS, () => dealNext(this.#snapshot.state));
      }
      case 'asking': {
        return this.#after(ANSWER_TIME_MS, () => expireQuestion(this.#snapshot.state));
      }
      case 'feedback': {
        const ms = isCorrect(state.record) ? FEEDBACK_MS.correct : FEEDBACK_MS.wrong;
        return this.#after(ms, () => continueRound(this.#snapshot.state));
      }
    }
  }

  /** Sound and vibration for entering a phase. */
  #announce(state: RoundState): void {
    if (state.phase === 'feedback') {
      const isRight = isCorrect(state.record);
      this.#play(isRight ? 'correct' : 'wrong');
      if (!isRight && this.#options.feedback().vibrate) {
        this.#options.haptics.vibrate(WRONG_ANSWER_VIBRATION);
      }
      return;
    }
    const sound = PHASE_SOUNDS[state.phase];
    if (sound !== undefined) {
      this.#play(sound);
    }
  }

  #after(ms: number, next: () => RoundState): number {
    this.#cancelTimer = this.#options.scheduler.after(ms, () => {
      this.#cancelTimer = null;
      this.#transition(next());
    });
    return ms;
  }

  #play(sound: SoundName): void {
    if (this.#options.feedback().sound) {
      this.#options.sound.play(sound);
    }
  }

  #clearTimer(): void {
    this.#cancelTimer?.();
    this.#cancelTimer = null;
  }

  /** The same object until the next change, so it is safe to keep in UI state. */
  get snapshot(): RoundSnapshot {
    return this.#snapshot;
  }

  subscribe(listener: RoundListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Shuffles, then deals the first card. Does nothing once the round has begun. */
  start(): void {
    this.#transition(beginShuffle(this.#snapshot.state));
  }

  answer(given: number): void {
    const { state, timing } = this.#snapshot;
    this.#transition(answer(state, given, this.#options.scheduler.now() - timing.startedAt));
  }

  /** Skips the rest of the right/wrong banner. */
  continueNow(): void {
    this.#transition(continueRound(this.#snapshot.state));
  }

  stop(): void {
    this.#transition(stopRound(this.#snapshot.state));
  }

  /** Cancels timers and drops listeners. The controller can't be used after. */
  dispose(): void {
    this.#clearTimer();
    this.#listeners.clear();
  }
}
