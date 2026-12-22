import { render } from '@testing-library/preact';
import { describe, expect, mock, spyOn, test } from 'bun:test';

import { TimerBar } from './timer-bar.tsx';

describe('TimerBar', () => {
  test('is decorative and drains on mount, then cancels on unmount', () => {
    const cancel = mock();
    const animate = spyOn(HTMLElement.prototype, 'animate').mockImplementation(
      () => ({ cancel, finished: Promise.resolve() }) as unknown as Animation,
    );
    const { container, unmount } = render(<TimerBar durationMs={1500} tone="display" class="x" />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild?.className).toBe('timer-bar timer-bar--display x');
    expect(animate).toHaveBeenCalledTimes(1);
    unmount();
    expect(cancel).toHaveBeenCalledTimes(1);
    animate.mockRestore();
  });
});
