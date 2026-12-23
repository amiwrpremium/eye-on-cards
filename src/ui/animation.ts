/**
 * Motion, written with the Web Animations API so timing lives next to the
 * game logic that drives it. Every helper respects "reduce motion".
 * @module
 */

export const EASE_STANDARD = 'cubic-bezier(0.2, 0, 0, 1)';

export const MOTION = {
  dealIn: 180,
  pop: 200,
  shake: 320,
  countUp: 700,
} as const;

export function isMotionReduced(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canAnimate(element: Element | null): element is Element {
  return element !== null && typeof element.animate === 'function';
}

function animateMotion(
  element: Element | null,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | null {
  if (!canAnimate(element) || isMotionReduced()) {
    return null;
  }
  return element.animate(keyframes, options);
}

/** A new card slides in from the right and settles. */
export function dealIn(element: Element | null): Animation | null {
  return animateMotion(
    element,
    [
      { opacity: 0, transform: 'translateX(36px) rotate(4deg)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: MOTION.dealIn, easing: EASE_STANDARD },
  );
}

/**
 * One card of the shuffle: the pile splits into two halves, they riffle back
 * together card by card, and the deck squares up. Even cards go left, odd
 * cards right; later cards start a little later, so the halves interleave.
 */
export function riffle(
  element: Element | null,
  index: number,
  durationMs: number,
): Animation | null {
  const side = index % 2 === 0 ? -1 : 1;
  const lift = -2 * index;
  return animateMotion(
    element,
    [
      { transform: `translate(0, ${lift}px) rotate(0deg)`, offset: 0 },
      {
        transform: `translate(${side * 58}px, ${lift + 10}px) rotate(${side * 9}deg)`,
        offset: 0.3,
      },
      {
        transform: `translate(${side * 22}px, ${lift - 6}px) rotate(${side * 3}deg)`,
        offset: 0.62,
      },
      { transform: `translate(0, ${lift}px) rotate(0deg)`, offset: 1 },
    ],
    { duration: durationMs, delay: index * 18, easing: EASE_STANDARD, fill: 'backwards' },
  );
}

/** A gentle scale-in for banners and the score. */
export function popIn(element: Element | null): Animation | null {
  return animateMotion(
    element,
    [
      { opacity: 0, transform: 'scale(0.96)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: MOTION.pop, easing: EASE_STANDARD },
  );
}

/** A short side-to-side shake for a wrong answer. */
export function shake(element: Element | null): Animation | null {
  return animateMotion(
    element,
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-6px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: MOTION.shake, easing: 'ease-in-out' },
  );
}

/**
 * Shrinks a timer bar from full to empty over `durationMs`. This is
 * information, not decoration, so it runs even with reduced motion.
 */
export function drain(element: Element | null, durationMs: number): Animation | null {
  if (!canAnimate(element)) {
    return null;
  }
  return element.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
    duration: durationMs,
    easing: 'linear',
    fill: 'forwards',
  });
}

/**
 * Stops an animation. Cancelling rejects its `finished` promise, so mark that
 * as handled first; nobody waits for a cancelled animation.
 */
export function cancelAnimation(animation: Animation | null): void {
  if (animation === null) {
    return;
  }
  void settle(animation.finished);
  animation.cancel();
}

async function settle(promise: Promise<unknown>): Promise<void> {
  try {
    await promise;
  } catch {
    // Expected: the animation was cancelled on purpose.
  }
}

/** Counts from 0 to `to`, easing out. Returns a function that cancels it. */
export function countUp(
  to: number,
  onFrame: (value: number) => void,
  durationMs: number = MOTION.countUp,
): () => void {
  if (isMotionReduced() || durationMs <= 0) {
    onFrame(to);
    return () => {
      // Nothing is running.
    };
  }
  let frame = 0;
  let start: number | null = null;
  const step = (time: number): void => {
    start ??= time;
    const progress = Math.min(1, (time - start) / durationMs);
    const eased = 1 - (1 - progress) ** 3;
    onFrame(Math.round(to * eased));
    if (progress < 1) {
      frame = requestAnimationFrame(step);
    }
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
  };
}
