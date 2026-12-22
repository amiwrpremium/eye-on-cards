import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

import type { Haptics, Scheduler, SoundPlayer } from '../application/ports.ts';
import type { PreferencesRepository } from '../application/preferences.ts';
import type { Random } from '../domain/random.ts';

/** Everything the UI needs from outside, passed down once so screens stay testable. */
export interface Services {
  readonly scheduler: Scheduler;
  readonly sound: SoundPlayer;
  readonly haptics: Haptics;
  readonly preferences: PreferencesRepository;
  /** A fresh, unpredictable random source for each round. */
  readonly createRandom: () => Random;
  readonly version: string;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (services === null) {
    throw new Error('useServices must be used inside <ServicesContext.Provider>');
  }
  return services;
}
