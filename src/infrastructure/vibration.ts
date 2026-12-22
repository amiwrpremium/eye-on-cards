import type { Haptics } from '../application/ports.ts';

/** Uses the Vibration API where it exists (most Android browsers); does nothing elsewhere. */
export function createVibrationHaptics(
  target: Partial<Pick<Navigator, 'vibrate'>> = navigator,
): Haptics {
  return {
    vibrate(pattern) {
      if (typeof target.vibrate === 'function') {
        target.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
      }
    },
  };
}
