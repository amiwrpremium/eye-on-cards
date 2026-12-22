import { describe, expect, mock, test } from 'bun:test';

import { createVibrationHaptics } from './vibration.ts';

describe('createVibrationHaptics', () => {
  test('passes the pattern to navigator.vibrate', () => {
    const vibrate = mock(() => true);
    const haptics = createVibrationHaptics({ vibrate });
    haptics.vibrate([80, 60, 80]);
    haptics.vibrate(40);
    expect(vibrate.mock.calls).toEqual([[[80, 60, 80]], [40]] as never);
  });

  test('does nothing when vibration is not supported', () => {
    expect(() => {
      createVibrationHaptics({}).vibrate(40);
    }).not.toThrow();
  });

  test('defaults to the global navigator', () => {
    expect(() => {
      createVibrationHaptics().vibrate(10);
    }).not.toThrow();
  });
});
