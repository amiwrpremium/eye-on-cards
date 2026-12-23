import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import {
  cancelAnimation,
  countUp,
  dealIn,
  drain,
  isMotionReduced,
  popIn,
  riffle,
  shake,
} from './animation.ts';

function setReducedMotion(isReduced: boolean): void {
  spyOn(globalThis, 'matchMedia').mockImplementation(
    (query: string) =>
      ({ matches: isReduced && query.includes('reduce'), media: query }) as MediaQueryList,
  );
}

function animatedElement(): { element: Element; animate: ReturnType<typeof mock> } {
  const element = document.createElement('div');
  const animate = mock(() => ({}) as Animation);
  element.animate = animate;
  return { element, animate };
}

afterEach(() => {
  mock.restore();
});

describe('motion helpers', () => {
  test.each([
    ['dealIn', dealIn, 180],
    ['popIn', popIn, 200],
    ['shake', shake, 320],
  ] as const)('%s animates for %p ms', (_name, helper, duration) => {
    setReducedMotion(false);
    const { element, animate } = animatedElement();
    expect(helper(element)).not.toBeNull();
    expect(animate).toHaveBeenCalledTimes(1);
    expect((animate.mock.calls[0] as unknown[])[1]).toMatchObject({ duration });
  });

  test.each([dealIn, popIn, shake])('skips motion when reduced', (helper) => {
    setReducedMotion(true);
    const { element, animate } = animatedElement();
    expect(helper(element)).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  test('skips a missing element', () => {
    setReducedMotion(false);
    expect(dealIn(null)).toBeNull();
    expect(drain(null, 100)).toBeNull();
  });

  test('skips browsers without the Web Animations API', () => {
    setReducedMotion(false);
    const element = document.createElement('div');
    Object.defineProperty(element, 'animate', { value: undefined });
    expect(popIn(element)).toBeNull();
  });
});

describe('riffle', () => {
  test('sends even cards left and odd cards right, a little later each', () => {
    setReducedMotion(false);
    const left = animatedElement();
    const right = animatedElement();
    riffle(left.element, 0, 1000);
    riffle(right.element, 3, 1000);
    const [leftFrames, leftOptions] = left.animate.mock.calls[0] as [
      Keyframe[],
      KeyframeAnimationOptions,
    ];
    const [rightFrames, rightOptions] = right.animate.mock.calls[0] as [
      Keyframe[],
      KeyframeAnimationOptions,
    ];
    expect(String(leftFrames[1]?.['transform'])).toContain('translate(-58px');
    expect(String(rightFrames[1]?.['transform'])).toContain('translate(58px');
    expect(leftOptions).toMatchObject({ duration: 1000, delay: 0 });
    expect(rightOptions).toMatchObject({ delay: 54 });
  });

  test('stays still with reduced motion', () => {
    setReducedMotion(true);
    expect(riffle(animatedElement().element, 1, 1000)).toBeNull();
  });
});

describe('drain', () => {
  test('runs a linear timer bar even with reduced motion', () => {
    setReducedMotion(true);
    const { element, animate } = animatedElement();
    drain(element, 5000);
    expect(animate.mock.calls[0]).toEqual([
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration: 5000, easing: 'linear', fill: 'forwards' },
    ] as never);
  });
});

describe('isMotionReduced', () => {
  test('reads the media query', () => {
    setReducedMotion(true);
    expect(isMotionReduced()).toBe(true);
  });
});

describe('countUp', () => {
  test('jumps straight to the end with reduced motion', () => {
    setReducedMotion(true);
    const frames: number[] = [];
    countUp(82, (value) => {
      frames.push(value);
    })();
    expect(frames).toEqual([82]);
  });

  test('jumps straight to the end for a zero duration', () => {
    setReducedMotion(false);
    const frames: number[] = [];
    countUp(
      5,
      (value) => {
        frames.push(value);
      },
      0,
    );
    expect(frames).toEqual([5]);
  });

  test('eases up to the target over animation frames', () => {
    setReducedMotion(false);
    const callbacks: FrameRequestCallback[] = [];
    spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    const frames: number[] = [];
    countUp(
      100,
      (value) => {
        frames.push(value);
      },
      100,
    );
    for (const time of [0, 50, 100]) {
      callbacks.shift()?.(time);
    }
    expect(frames).toEqual([0, 88, 100]);
    expect(callbacks).toHaveLength(0);
  });

  test('can be cancelled', () => {
    setReducedMotion(false);
    spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 7);
    const cancel = spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {
      // Nothing to cancel in the test.
    });
    countUp(10, () => {
      // Frames are not run.
    })();
    expect(cancel).toHaveBeenCalledWith(7);
  });
});

describe('cancelAnimation', () => {
  test('cancels without an unhandled rejection', async () => {
    const { promise: finished, reject } = Promise.withResolvers<Animation>();
    const cancel = mock(() => {
      reject(new DOMException('The animation was canceled.', 'AbortError'));
    });
    cancelAnimation({ finished, cancel } as unknown as Animation);
    expect(cancel).toHaveBeenCalledTimes(1);
    await expect(finished).rejects.toThrow('canceled');
  });

  test('ignores a missing animation', () => {
    expect(() => {
      cancelAnimation(null);
    }).not.toThrow();
  });
});
