/**
 * Ports: what the application needs from the outside world. Browser
 * adapters implement them in `infrastructure/`; tests use fakes.
 * @module
 */

import type { ResolvedTheme } from '../domain/settings.ts';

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

export type SoundName = 'shuffle' | 'deal' | 'correct' | 'wrong';

export interface SoundPlayer {
  play(sound: SoundName): void;
  /** Browsers only allow audio after a tap; call this from one. */
  unlock(): void;
}

export interface Haptics {
  vibrate(pattern: number | readonly number[]): void;
}

/** Shows the browser's install dialog. Resolves true if the player installed. */
export type Install = () => Promise<boolean>;

/** Swaps in a waiting new version of the app and reloads. */
export type ApplyUpdate = () => void;

/** The page's look: light or dark, and the suit colors. */
export interface Appearance {
  isSystemDark(): boolean;
  /** Calls `onChange` when the device switches between light and dark. */
  watchSystemTheme(onChange: (isDark: boolean) => void): Cancel;
  apply(theme: ResolvedTheme, hasFourColorSuits: boolean): void;
}

/** Saves text as a file on the player's device. Nothing is sent anywhere. */
export type SaveFile = (name: string, text: string) => void;

/** Calls `onLeave` when the player leaves the app or tab. Returns a stop function. */
export type WatchLeaving = (onLeave: () => void) => Cancel;
