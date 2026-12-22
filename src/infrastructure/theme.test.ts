import { describe, expect, mock, test } from 'bun:test';

import {
  THEME_COLORS,
  applyAppearance,
  applyFourColorSuits,
  applyTheme,
  browserAppearance,
  isSystemDark,
  watchSystemTheme,
} from './theme.ts';

describe('applyTheme', () => {
  test('sets the data attribute, color scheme and browser bar color', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);

    applyTheme('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(meta.getAttribute('content')).toBe(THEME_COLORS.dark);

    applyTheme('light');
    expect(meta.getAttribute('content')).toBe(THEME_COLORS.light);
    meta.remove();
  });
});

describe('watchSystemTheme', () => {
  test('reports changes until stopped', () => {
    const media = new EventTarget();
    const onChange = mock();
    const stop = watchSystemTheme(onChange, media);
    media.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    stop();
    media.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
    expect(onChange.mock.calls).toEqual([[true]]);
  });

  test('watches the real media query by default', () => {
    const stop = watchSystemTheme(() => {
      // no-op
    });
    expect(typeof stop).toBe('function');
    stop();
  });
});

describe('isSystemDark', () => {
  test('reads the media query', () => {
    expect(typeof isSystemDark()).toBe('boolean');
  });
});

describe('applyFourColorSuits', () => {
  test('toggles the data attribute', () => {
    applyFourColorSuits(true);
    expect(document.documentElement.dataset['fourColor']).toBe('');
    applyFourColorSuits(false);
    expect(document.documentElement.dataset['fourColor']).toBeUndefined();
  });
});

describe('applyAppearance', () => {
  test('applies the resolved theme and suit colors', () => {
    applyAppearance({ theme: 'system', fourColorSuits: true }, true);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.dataset['fourColor']).toBe('');
  });
});

describe('browserAppearance', () => {
  test('applies theme and suit colors to the page', () => {
    browserAppearance.apply('dark', true);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.dataset['fourColor']).toBe('');
    expect(typeof browserAppearance.isSystemDark()).toBe('boolean');
    const stop = browserAppearance.watchSystemTheme(() => {
      // Not triggered in this test.
    });
    stop();
  });
});
