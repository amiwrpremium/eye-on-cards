import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

import type { Haptics, Scheduler, SoundPlayer } from '../application/ports.ts';
import type { PreferencesRepository } from '../application/preferences.ts';
import type { Random } from '../domain/random.ts';
import type { Install } from '../infrastructure/install-prompt.ts';
import type { ApplyUpdate } from '../infrastructure/service-worker.ts';

/** How this device can install the app when there is no browser prompt. */
export type InstallHelp = 'manual' | 'installed' | 'none';

/** Everything the UI needs from outside, passed down once so screens stay testable. */
export interface Services {
  readonly scheduler: Scheduler;
  readonly sound: SoundPlayer;
  readonly haptics: Haptics;
  readonly preferences: PreferencesRepository;
  /** A fresh, unpredictable random source for each round. */
  readonly createRandom: () => Random;
  readonly version: string;
  /** Calls back with an install function whenever the browser offers to install. */
  readonly watchInstall: (onChange: (install: Install | null) => void) => () => void;
  readonly installHelp: InstallHelp;
  /** Calls back when a new version of the app is waiting. */
  readonly watchUpdates: (onReady: (apply: ApplyUpdate) => void) => () => void;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (services === null) {
    throw new Error('useServices must be used inside <ServicesContext.Provider>');
  }
  return services;
}
