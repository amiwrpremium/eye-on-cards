import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

import { cancelAnimation, drain } from '../animation.ts';

interface TimerBarProps {
  readonly durationMs: number;
  /** `display` is the quiet bar under a dealt card; `answer` is the question countdown. */
  readonly tone: 'display' | 'answer';
  readonly class?: string | undefined;
}

/** A bar that empties over `durationMs`. Give it a new `key` to restart it. */
export function TimerBar({ durationMs, tone, class: className }: TimerBarProps): JSX.Element {
  const fill = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const animation = drain(fill.current, durationMs);
    return () => {
      cancelAnimation(animation);
    };
  }, [durationMs]);
  return (
    <div
      class={['timer-bar', `timer-bar--${tone}`, className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <div class="timer-bar__fill" ref={fill} />
    </div>
  );
}
