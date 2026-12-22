import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

import type { Cancel, Scheduler } from '../application/ports.ts';

export const APP_NAME = 'Eye on Cards';

/** Sets the tab title, for example "Settings · Eye on Cards". */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    document.title = title === null ? APP_NAME : `${title} · ${APP_NAME}`;
  }, [title]);
}

/**
 * Moves focus to the element when the screen opens, so screen readers announce
 * the new page. Put it on the screen's heading with `tabIndex={-1}`.
 */
export function useFocusOnMount<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

/** Listens for key presses on the whole page while `isActive`. */
export function useKeyDown(handler: (event: KeyboardEvent) => void, isActive = true): void {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  // A layout effect, so keys work from the first frame the screen is shown.
  useLayoutEffect(() => {
    if (!isActive) {
      return;
    }
    const listener = (event: KeyboardEvent): void => {
      latest.current(event);
    };
    addEventListener('keydown', listener);
    return () => {
      removeEventListener('keydown', listener);
    };
  }, [isActive]);
}

/** Re-renders every `intervalMs` while active and returns the scheduler's current time. */
export function useNow(scheduler: Scheduler, intervalMs: number, isActive: boolean): number {
  const [now, setNow] = useState(() => scheduler.now());
  // A layout effect: the first tick lands before paint, so a stale time never shows.
  useLayoutEffect(() => {
    if (!isActive) {
      return;
    }
    let cancel: Cancel | null = null;
    const tick = (): void => {
      setNow(scheduler.now());
      cancel = scheduler.after(intervalMs, tick);
    };
    tick();
    return () => {
      cancel?.();
    };
  }, [scheduler, intervalMs, isActive]);
  return isActive ? now : scheduler.now();
}
