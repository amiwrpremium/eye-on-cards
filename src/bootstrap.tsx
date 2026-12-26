import { render } from 'preact';

import type { ApplyUpdate } from './application/ports.ts';
import { createPreferencesRepository } from './application/preferences.ts';
import { createReplayChannel } from './application/replay-channel.ts';
import { createSecureRandom } from './domain/random.ts';
import { browserScheduler } from './infrastructure/browser-scheduler.ts';
import {
  currentPlatform,
  requiresManualInstall,
  watchInstallPrompt,
} from './infrastructure/install-prompt.ts';
import { watchForLeaving } from './infrastructure/leave-guard.ts';
import { saveTextFile } from './infrastructure/save-file.ts';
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

/** Composition root: builds the real browser services and renders the app into `root`. */
export function bootstrap(root: HTMLElement, options: BootstrapOptions): Services {
  const updates = createReplayChannel<ApplyUpdate>();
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
    saveFile: (name, text) => {
      saveTextFile(name, text);
    },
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
