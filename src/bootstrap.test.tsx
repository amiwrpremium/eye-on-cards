import { act, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { render } from 'preact';

import { bootstrap } from './bootstrap.tsx';
import type { Services } from './ui/services.tsx';

const mounted: HTMLElement[] = [];

afterEach(async () => {
  Reflect.deleteProperty(navigator, 'serviceWorker');
  for (const container of mounted.splice(0)) {
    await act(() => {
      render(null, container);
    });
    container.remove();
  }
  mock.restore();
});

async function boot(isServiceWorkerEnabled: boolean): Promise<Services> {
  const container = document.createElement('div');
  document.body.append(container);
  mounted.push(container);
  let services: Services | undefined;
  await act(() => {
    services = bootstrap(container, { version: '9.9.9', isServiceWorkerEnabled });
  });
  if (services === undefined) {
    throw new Error('bootstrap returned no services');
  }
  return services;
}

describe('bootstrap', () => {
  test('renders the app with real browser services', async () => {
    await boot(false);
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDefined();
  });

  test('saves files through the browser download', async () => {
    const created = spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    const clicked = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const services = await boot(false);
    services.saveFile('backup.json', '{}');
    expect(created).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  test('starts a round with the real browser services', async () => {
    await boot(false);
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    });
    expect(screen.getByRole('banner').textContent).toContain('Shuffling');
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
  });
});
