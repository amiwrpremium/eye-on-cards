import type { Appearance } from '../application/ports.ts';
import { resolveTheme, type ResolvedTheme, type Settings } from '../domain/settings.ts';

/** Matches the page background, so the browser bar blends in. */
export const THEME_COLORS: Readonly<Record<ResolvedTheme, string>> = {
  light: '#f5f6fa',
  dark: '#111318',
};

export const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Sets the theme on the page: CSS reads `data-theme`, the browser reads `color-scheme`. */
export function applyTheme(
  resolved: ResolvedTheme,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset['theme'] = resolved;
  root.style.colorScheme = resolved;
  for (const meta of root.ownerDocument.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', THEME_COLORS[resolved]);
  }
}

/** Turns four-color suits on or off; CSS reads `data-four-color`. */
export function applyFourColorSuits(
  isOn: boolean,
  root: HTMLElement = document.documentElement,
): void {
  root.toggleAttribute('data-four-color', isOn);
}

/**
 * Applies saved appearance settings. Runs inline before the page paints, so
 * a dark-theme player never sees a flash of light theme.
 */
export function applyAppearance(
  settings: Pick<Settings, 'theme' | 'fourColorSuits'>,
  isDark: boolean,
  root: HTMLElement = document.documentElement,
): void {
  applyTheme(resolveTheme(settings.theme, isDark), root);
  applyFourColorSuits(settings.fourColorSuits, root);
}

/** Calls `onChange` when the system switches between light and dark. */
export function watchSystemTheme(
  onChange: (isDark: boolean) => void,
  media: Pick<MediaQueryList, 'addEventListener' | 'removeEventListener'> = matchMedia(DARK_QUERY),
): () => void {
  const listener = (event: { readonly matches: boolean }): void => {
    onChange(event.matches);
  };
  media.addEventListener('change', listener);
  return () => {
    media.removeEventListener('change', listener);
  };
}

export function isSystemDark(): boolean {
  return matchMedia(DARK_QUERY).matches;
}

/** The real page, for the app. */
export const browserAppearance: Appearance = {
  isSystemDark,
  watchSystemTheme: (onChange) => watchSystemTheme(onChange),
  apply: (theme, fourColorSuits) => {
    applyTheme(theme);
    applyFourColorSuits(fourColorSuits);
  },
};
