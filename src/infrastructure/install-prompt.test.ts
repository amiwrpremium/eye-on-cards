import { describe, expect, mock, test } from 'bun:test';

import type { Install } from '../application/ports.ts';
import { currentPlatform, requiresManualInstall, watchInstallPrompt } from './install-prompt.ts';

function promptEvent(
  outcome: 'accepted' | 'dismissed',
): Event & { prompt: ReturnType<typeof mock> } {
  return Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: mock(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
}

describe('watchInstallPrompt', () => {
  test('keeps the prompt and offers an install function', async () => {
    const target = new EventTarget();
    const offers: (Install | null)[] = [];
    watchInstallPrompt((install) => {
      offers.push(install);
    }, target);

    const event = promptEvent('accepted');
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(offers).toHaveLength(1);

    const installed = await offers[0]?.();
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(installed).toBe(true);
    expect(offers.at(-1)).toBeNull();
  });

  test('reports a dismissed prompt', async () => {
    const target = new EventTarget();
    let install: Install | null = null;
    watchInstallPrompt((next) => {
      install ??= next;
    }, target);
    target.dispatchEvent(promptEvent('dismissed'));
    expect(await (install as Install | null)?.()).toBe(false);
  });

  test('withdraws the offer once the app is installed', () => {
    const target = new EventTarget();
    const onChange = mock();
    watchInstallPrompt(onChange, target);
    target.dispatchEvent(new Event('appinstalled'));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  test('stops listening when stopped', () => {
    const target = new EventTarget();
    const onChange = mock();
    const stop = watchInstallPrompt(onChange, target);
    stop();
    target.dispatchEvent(promptEvent('accepted'));
    target.dispatchEvent(new Event('appinstalled'));
    expect(onChange).not.toHaveBeenCalled();
  });

  test('listens on the window by default', () => {
    const onChange = mock();
    const stop = watchInstallPrompt(onChange);
    dispatchEvent(new Event('appinstalled'));
    stop();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('requiresManualInstall', () => {
  const browser = { maxTouchPoints: 0, isStandalone: false };

  test.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, true],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5, true],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, true],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, false],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5, false],
  ])('%s with %p touch points is %p', (userAgent, maxTouchPoints, expected) => {
    expect(requiresManualInstall({ ...browser, userAgent, maxTouchPoints })).toBe(expected);
  });

  test('is false once the app runs installed', () => {
    expect(
      requiresManualInstall({ userAgent: 'iPhone', maxTouchPoints: 5, isStandalone: true }),
    ).toBe(false);
  });

  test('reads the current browser by default', () => {
    expect(typeof requiresManualInstall()).toBe('boolean');
    expect(currentPlatform().isStandalone).toBe(false);
  });
});
