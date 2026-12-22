import { describe, expect, mock, spyOn, test } from 'bun:test';

import { SKIP_WAITING_MESSAGE } from '../offline/cache-strategy.ts';
import { registerServiceWorker, reloadPage } from './service-worker.ts';

class FakeWorker extends EventTarget {
  state: ServiceWorkerState = 'installing';
  readonly messages: unknown[] = [];

  postMessage(message: unknown): void {
    this.messages.push(message);
  }
}

class FakeRegistration extends EventTarget {
  waiting: FakeWorker | null = null;
  installing: FakeWorker | null = null;
  updates = 0;
  failUpdate = false;

  update(): Promise<void> {
    this.updates += 1;
    return this.failUpdate ? Promise.reject(new Error('offline')) : Promise.resolve();
  }
}

class FakeVisibility extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
}

class FakeContainer extends EventTarget {
  controller: object | null = {};
  readonly registration = new FakeRegistration();
  readonly calls: unknown[][] = [];

  register(...parameters: unknown[]): Promise<FakeRegistration> {
    this.calls.push(parameters);
    return Promise.resolve(this.registration);
  }
}

function setup(): {
  visibility: FakeVisibility;
  container: FakeContainer;
  reload: ReturnType<typeof mock>;
  updates: (() => void)[];
  register: () => Promise<unknown>;
} {
  const container = new FakeContainer();
  const visibility = new FakeVisibility();
  const reload = mock();
  const updates: (() => void)[] = [];
  return {
    visibility,
    container,
    reload,
    updates,
    register: () =>
      registerServiceWorker({
        url: './sw.js',
        onUpdateReady: (apply) => {
          updates.push(apply);
        },
        container: container as unknown as ServiceWorkerContainer,
        reload,
        visibility,
      }),
  };
}

describe('registerServiceWorker', () => {
  test('registers with the app scope and no HTTP cache for the worker script', async () => {
    const { container, register } = setup();
    await register();
    expect(container.calls).toEqual([['./sw.js', { scope: './', updateViaCache: 'none' }]]);
  });

  test('returns null where service workers are not supported', async () => {
    const onUpdateReady = mock();
    const result = await registerServiceWorker({
      url: './sw.js',
      onUpdateReady,
      container: undefined,
    });
    expect(result).toBeNull();
    expect(onUpdateReady).not.toHaveBeenCalled();
  });

  test('offers an update that was already waiting', async () => {
    const { container, register, updates } = setup();
    const waiting = new FakeWorker();
    container.registration.waiting = waiting;
    await register();
    expect(updates).toHaveLength(1);
    updates[0]?.();
    expect(waiting.messages).toEqual([SKIP_WAITING_MESSAGE]);
  });

  test('does not offer a waiting worker on the very first visit', async () => {
    const { container, register, updates } = setup();
    container.controller = null;
    container.registration.waiting = new FakeWorker();
    await register();
    expect(updates).toEqual([]);
  });

  test('offers a new version once it has installed', async () => {
    const { container, register, updates } = setup();
    await register();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    container.registration.dispatchEvent(new Event('updatefound'));

    worker.dispatchEvent(new Event('statechange'));
    expect(updates).toEqual([]);

    worker.state = 'installed';
    worker.dispatchEvent(new Event('statechange'));
    expect(updates).toHaveLength(1);
  });

  test('ignores an update found with no installing worker', async () => {
    const { container, register, updates } = setup();
    await register();
    container.registration.dispatchEvent(new Event('updatefound'));
    expect(updates).toEqual([]);
  });

  test('ignores the first install, which has no previous controller', async () => {
    const { container, register, updates } = setup();
    container.controller = null;
    await register();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    container.registration.dispatchEvent(new Event('updatefound'));
    worker.state = 'installed';
    worker.dispatchEvent(new Event('statechange'));
    expect(updates).toEqual([]);
  });

  test('reloads only after the player accepts an update', async () => {
    const { container, register, updates, reload } = setup();
    container.registration.waiting = new FakeWorker();
    await register();

    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();

    updates[0]?.();
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('looks for a new version when the app comes back into view', async () => {
    const { container, visibility, register } = setup();
    await register();
    visibility.visibilityState = 'hidden';
    visibility.dispatchEvent(new Event('visibilitychange'));
    expect(container.registration.updates).toBe(0);
    visibility.visibilityState = 'visible';
    visibility.dispatchEvent(new Event('visibilitychange'));
    expect(container.registration.updates).toBe(1);
  });

  test('ignores a failed update check', async () => {
    const { container, visibility, register } = setup();
    await register();
    container.registration.failUpdate = true;
    visibility.dispatchEvent(new Event('visibilitychange'));
    await Bun.sleep(0);
    expect(container.registration.updates).toBe(1);
  });

  test('does nothing in a browser without service workers', async () => {
    expect(await registerServiceWorker({ url: './sw.js', onUpdateReady: mock() })).toBeNull();
  });
});

describe('reloadPage', () => {
  test('reloads the current page', () => {
    const reload = spyOn(location, 'reload').mockImplementation(() => {
      // Keep the test page.
    });
    reloadPage();
    expect(reload).toHaveBeenCalledTimes(1);
    reload.mockRestore();
  });
});
