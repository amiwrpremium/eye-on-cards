/**
 * A tiny event channel that remembers its last value, so a listener that
 * subscribes late still hears it. The service worker can report an update
 * before the UI has started listening.
 * @module
 */

export interface ReplayChannel<T> {
  readonly announce: (value: T) => void;
  readonly watch: (listener: (value: T) => void) => () => void;
}

export function createReplayChannel<T>(): ReplayChannel<T> {
  const listeners = new Set<(value: T) => void>();
  const latest: { value?: T } = {};
  return {
    announce: (value) => {
      latest.value = value;
      for (const listener of listeners) {
        listener(value);
      }
    },
    watch: (listener) => {
      listeners.add(listener);
      if ('value' in latest) {
        listener(latest.value);
      }
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
