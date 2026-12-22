import { act, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { render } from 'preact';

import { bootstrap, createUpdateChannel } from './bootstrap.tsx';
import { APP_VERSION, IS_SERVICE_WORKER_ENABLED } from './env.ts';

const mounted: HTMLElement[] = [];

afterEach(async () => {
  for (const container of mounted.splice(0)) {
    await act(() => {
      render(null, container);
    });
    container.remove();
  }
  mock.restore();
});

async function boot(isServiceWorkerEnabled: boolean): Promise<void> {
  const container = document.createElement('div');
  document.body.append(container);
  mounted.push(container);
  await act(() => {
    bootstrap(container, { version: '9.9.9', isServiceWorkerEnabled });
  });
}

describe('bootstrap', () => {
  test('renders the app with real browser services', async () => {
    await boot(false);
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDefined();
  });

  test('deals a securely shuffled round', async () => {
    await boot(false);
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    });
    expect(screen.getByRole('banner').textContent).toContain('Card 1 of 52');
  });

  test('knows when it runs as an installed app', async () => {
    spyOn(globalThis, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('standalone'),
          addEventListener: mock(),
          removeEventListener: mock(),
        }) as unknown as MediaQueryList,
    );
    await boot(false);
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    });
    expect(screen.getByText('Installed on this device')).toBeDefined();
  });

  test('tries to register the service worker when enabled, and survives failure', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {
      // Keep test output clean.
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        addEventListener: mock(),
        controller: null,
        register: mock(() => Promise.reject(new Error('blocked'))),
      },
    });
    await boot(true);
    await Bun.sleep(0);
    expect(warn).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });
});

describe('createUpdateChannel', () => {
  test('replays an update announced before anyone listened', () => {
    const channel = createUpdateChannel();
    const apply = mock();
    channel.announce(apply);
    const late = mock();
    const stop = channel.watch(late);
    expect(late).toHaveBeenCalledWith(apply);

    const next = mock();
    channel.announce(next);
    expect(late).toHaveBeenLastCalledWith(next);
    stop();
    channel.announce(mock());
    expect(late).toHaveBeenCalledTimes(2);
  });

  test('tells current listeners straight away', () => {
    const channel = createUpdateChannel();
    const listener = mock();
    channel.watch(listener);
    expect(listener).not.toHaveBeenCalled();
    const apply = mock();
    channel.announce(apply);
    expect(listener).toHaveBeenCalledWith(apply);
  });
});

describe('env', () => {
  test('falls back to development values outside a production build', () => {
    expect(APP_VERSION).toBe('dev');
    expect(IS_SERVICE_WORKER_ENABLED).toBe(false);
  });
});
