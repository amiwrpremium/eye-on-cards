/**
 * Registers the service worker that makes the app work offline, and reports
 * when a new version is waiting so the player can choose when to reload.
 * @module
 */

export const SKIP_WAITING_MESSAGE = { type: 'SKIP_WAITING' } as const;

export type ApplyUpdate = () => void;

type Container = Pick<ServiceWorkerContainer, 'addEventListener' | 'controller' | 'register'>;

export interface RegisterOptions {
  readonly url: string;
  /** Called with a function that swaps in the waiting version and reloads. */
  readonly onUpdateReady: (apply: ApplyUpdate) => void;
  readonly container?: Container | undefined;
  readonly reload?: () => void;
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
