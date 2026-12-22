/**
 * Ports: what the application needs from the outside world. Browser
 * adapters implement them in `infrastructure/`; tests use fakes.
 * @module
 */

export type Cancel = () => void;

export interface Scheduler {
  /** Runs `callback` once after `ms` milliseconds. */
  after(ms: number, callback: () => void): Cancel;
  /** Milliseconds from an arbitrary start; only differences matter. */
  now(): number;
}

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export type SoundName = 'deal' | 'correct' | 'wrong';

export interface SoundPlayer {
  play(sound: SoundName): void;
  /** Browsers only allow audio after a tap; call this from one. */
  unlock(): void;
}

export interface Haptics {
  vibrate(pattern: number | readonly number[]): void;
}
