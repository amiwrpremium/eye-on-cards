import type { KeyValueStore } from '../application/ports.ts';

/** Keeps values in memory. Used when the browser blocks storage, such as some private modes. */
export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      data.set(key, value);
    },
    remove: (key) => {
      data.delete(key);
    },
  };
}

function tryGetStorage(getStorage: () => Storage): Storage | null {
  try {
    return getStorage();
  } catch {
    return null;
  }
}

/**
 * Wraps `localStorage`. Falls back to memory if it is blocked: even reading
 * the `localStorage` property can throw in sandboxed frames.
 */
export function createBrowserStore(getStorage: () => Storage = () => localStorage): KeyValueStore {
  const fallback = createMemoryStore();
  const storage = tryGetStorage(getStorage);
  if (storage === null) {
    return fallback;
  }
  return {
    get: (key) => {
      try {
        return storage.getItem(key);
      } catch {
        return fallback.get(key);
      }
    },
    set: (key, value) => {
      try {
        storage.setItem(key, value);
      } catch {
        fallback.set(key, value);
      }
    },
    remove: (key) => {
      try {
        storage.removeItem(key);
      } catch {
        fallback.remove(key);
      }
    },
  };
}
