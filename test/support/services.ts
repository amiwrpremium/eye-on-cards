import { createPreferencesRepository } from '../../src/application/preferences.ts';
import { mulberry32 } from '../../src/domain/random.ts';
import type { Install } from '../../src/infrastructure/install-prompt.ts';
import type { ApplyUpdate } from '../../src/infrastructure/service-worker.ts';
import type { InstallHelp, Services } from '../../src/ui/services.tsx';
import { ManualScheduler, MemoryStore, RecordingHaptics, RecordingSound } from './fakes.ts';

export interface TestServices extends Services {
  readonly scheduler: ManualScheduler;
  readonly sound: RecordingSound;
  readonly haptics: RecordingHaptics;
  readonly store: MemoryStore;
  /** Simulates the browser offering (or withdrawing) an install prompt. */
  offerInstall: (install: Install | null) => void;
  /** Simulates a new version of the app becoming ready. */
  announceUpdate: (apply: ApplyUpdate) => void;
}

/** Services backed by fakes: a manual clock, recorded sounds and in-memory storage. */
export function createTestServices(seed = 42, installHelp: InstallHelp = 'none'): TestServices {
  const store = new MemoryStore();
  const installListeners = new Set<(install: Install | null) => void>();
  const updateListeners = new Set<(apply: ApplyUpdate) => void>();
  return {
    scheduler: new ManualScheduler(),
    sound: new RecordingSound(),
    haptics: new RecordingHaptics(),
    store,
    preferences: createPreferencesRepository(store),
    createRandom: () => mulberry32(seed),
    version: '1.2.3',
    installHelp,
    watchInstall: (onChange) => {
      installListeners.add(onChange);
      return () => installListeners.delete(onChange);
    },
    watchUpdates: (onReady) => {
      updateListeners.add(onReady);
      return () => updateListeners.delete(onReady);
    },
    offerInstall: (install) => {
      for (const listener of installListeners) {
        listener(install);
      }
    },
    announceUpdate: (apply) => {
      for (const listener of updateListeners) {
        listener(apply);
      }
    },
  };
}
