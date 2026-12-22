/**
 * Registers the service worker that makes the app work offline, and reports
 * when a new version is waiting so the player can choose when to reload.
 * @module
 */

import type { ApplyUpdate } from '../application/ports.ts';
import { SKIP_WAITING_MESSAGE } from '../offline/cache-strategy.ts';

type Visibility = Pick<Document, 'addEventListener' | 'visibilityState'>;

type Container = Pick<ServiceWorkerContainer, 'addEventListener' | 'controller' | 'register'>;

export interface RegisterOptions {
  readonly url: string;
  /** Called with a function that swaps in the waiting version and reloads. */
  readonly onUpdateReady: (apply: ApplyUpdate) => void;
  readonly container?: Container | undefined;
  readonly reload?: () => void;
  /** Checks for a new version whenever this becomes visible again. */
  readonly visibility?: Visibility;
}

export function reloadPage(): void {
  location.reload();
}

function browserContainer(): Container | undefined {
  return 'serviceWorker' in navigator ? navigator.serviceWorker : undefined;
}

/** Returns the registration, or `null` where service workers aren't available. */
export async function registerServiceWorker({
  url,
  onUpdateReady,
  container = browserContainer(),
  reload = reloadPage,
  visibility = document,
}: RegisterOptions): Promise<ServiceWorkerRegistration | null> {
  if (container === undefined) {
    return null;
  }
  let hasAcceptedUpdate = false;

  const offer = (worker: ServiceWorker): void => {
    onUpdateReady(() => {
      hasAcceptedUpdate = true;
      worker.postMessage(SKIP_WAITING_MESSAGE);
    });
  };

  container.addEventListener('controllerchange', () => {
    // The first install also changes the controller; only reload for an update the player accepted.
    if (!hasAcceptedUpdate) {
      return;
    }
    hasAcceptedUpdate = false;
    reload();
  });

  const registration = await container.register(url, { scope: './', updateViaCache: 'none' });

  if (registration.waiting !== null && container.controller !== null) {
    offer(registration.waiting);
  }
  // Hash routes never load a new page, so an app left open would never notice a
  // release. Look again each time the player comes back to it.
  visibility.addEventListener('visibilitychange', () => {
    if (visibility.visibilityState === 'visible') {
      void checkForUpdate(registration);
    }
  });
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && container.controller !== null) {
        offer(worker);
      }
    });
  });
  return registration;
}

async function checkForUpdate(registration: ServiceWorkerRegistration): Promise<void> {
  try {
    await registration.update();
  } catch {
    // Offline or the server is unreachable: try again next time.
  }
}
