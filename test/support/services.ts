import { createPreferencesRepository } from '../../src/application/preferences.ts';
import { mulberry32 } from '../../src/domain/random.ts';
import type { Services } from '../../src/ui/services.tsx';
import { ManualScheduler, MemoryStore, RecordingHaptics, RecordingSound } from './fakes.ts';

export interface TestServices extends Services {
  readonly scheduler: ManualScheduler;
  readonly sound: RecordingSound;
  readonly haptics: RecordingHaptics;
  readonly store: MemoryStore;
}

/** Services backed by fakes: a manual clock, recorded sounds and in-memory storage. */
export function createTestServices(seed = 42): TestServices {
  const store = new MemoryStore();
  return {
    scheduler: new ManualScheduler(),
    sound: new RecordingSound(),
    haptics: new RecordingHaptics(),
    store,
    preferences: createPreferencesRepository(store),
    createRandom: () => mulberry32(seed),
    version: '1.2.3',
  };
}
