/**
 * Fair play: leaving the app or tab mid-round stops the round, so players
 * can't look things up elsewhere.
 * @module
 */

type EventSource = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

export interface LeaveTargets {
  readonly document: EventSource & Pick<Document, 'visibilityState'>;
  readonly window: EventSource;
}

function browserTargets(): LeaveTargets {
  return { document, window: globalThis };
}

/**
 * Calls `onLeave` when the page is hidden, loses focus or is unloaded, and
 * straight away if it is already hidden. Returns a stop function.
 */
export function watchForLeaving(
  onLeave: () => void,
  targets: LeaveTargets = browserTargets(),
): () => void {
  const handleVisibility = (): void => {
    if (targets.document.visibilityState === 'hidden') {
      onLeave();
    }
  };
  const handleLeave = (): void => {
    onLeave();
  };
  targets.document.addEventListener('visibilitychange', handleVisibility);
  targets.window.addEventListener('blur', handleLeave);
  targets.window.addEventListener('pagehide', handleLeave);
  handleVisibility();
  return () => {
    targets.document.removeEventListener('visibilitychange', handleVisibility);
    targets.window.removeEventListener('blur', handleLeave);
    targets.window.removeEventListener('pagehide', handleLeave);
  };
}
