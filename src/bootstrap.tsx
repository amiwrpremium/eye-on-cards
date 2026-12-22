import { render } from 'preact';

import type { ApplyUpdate } from './application/ports.ts';
import { createPreferencesRepository } from './application/preferences.ts';
import { createSecureRandom } from './domain/random.ts';
import { browserScheduler } from './infrastructure/browser-scheduler.ts';
import {
  currentPlatform,
  requiresManualInstall,
  watchInstallPrompt,
} from './infrastructure/install-prompt.ts';
import { watchForLeaving } from './infrastructure/leave-guard.ts';
import { registerServiceWorker } from './infrastructure/service-worker.ts';
import { createBrowserStore } from './infrastructure/storage.ts';
import { browserAppearance } from './infrastructure/theme.ts';
import { createVibrationHaptics } from './infrastructure/vibration.ts';
import { WebAudioSoundPlayer } from './infrastructure/web-audio-sound.ts';
import { App } from './ui/app.tsx';
import { ServicesContext, type InstallHelp, type Services } from './ui/services.tsx';

export interface BootstrapOptions {
  readonly version: string;
  readonly isServiceWorkerEnabled: boolean;
  readonly serviceWorkerUrl?: string;
}

function installHelp(): InstallHelp {
  const platform = currentPlatform();
  if (platform.isStandalone) {
    return 'installed';
  }
  return requiresManualInstall(platform) ? 'manual' : 'none';
}

/** Small event channel: the service worker may report an update before the UI subscribes. */
export function createUpdateChannel(): {
  readonly announce: (apply: ApplyUpdate) => void;
  readonly watch: Services['watchUpdates'];
} {
  const listeners = new Set<(apply: ApplyUpdate) => void>();
  let pending: ApplyUpdate | null = null;
  return {
    announce: (apply) => {
      pending = apply;
      for (const listener of listeners) {
        listener(apply);
      }
    },
    watch: (onReady) => {
      listeners.add(onReady);
      if (pending !== null) {
        onReady(pending);
      }
      return () => {
        listeners.delete(onReady);
      };
    },
  };
}

/** Composition root: builds the real browser services and renders the app into `root`. */
export function bootstrap(root: HTMLElement, options: BootstrapOptions): Services {
  const updates = createUpdateChannel();
  const services: Services = {
    scheduler: browserScheduler,
    sound: new WebAudioSoundPlayer(),
    haptics: createVibrationHaptics(),
    preferences: createPreferencesRepository(createBrowserStore()),
    createRandom: () => createSecureRandom(),
    version: options.version,
    watchInstall: (onChange) => watchInstallPrompt(onChange),
    installHelp: installHelp(),
    watchUpdates: updates.watch,
    appearance: browserAppearance,
    watchLeaving: (onLeave) => watchForLeaving(onLeave),
  };

  render(
    <ServicesContext.Provider value={services}>
      <App />
    </ServicesContext.Provider>,
    root,
  );

  if (options.isServiceWorkerEnabled) {
    void startOfflineSupport(options.serviceWorkerUrl ?? './sw.js', updates.announce);
  }
  return services;
}

async function startOfflineSupport(
  url: string,
  onUpdateReady: (apply: ApplyUpdate) => void,
): Promise<void> {
  try {
    await registerServiceWorker({ url, onUpdateReady });
  } catch (error) {
    // Offline support is an extra; the app works without it.
    console.warn('Service worker registration failed', error);
  }
}
