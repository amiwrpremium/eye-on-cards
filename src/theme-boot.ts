/**
 * Inlined into the page head by the build, before the stylesheet, so the
 * saved theme applies before the first paint.
 */
import { createPreferencesRepository } from './application/preferences.ts';
import { applyAppearance, isSystemDark } from './infrastructure/theme.ts';
import { createBrowserStore } from './infrastructure/storage.ts';

applyAppearance(createPreferencesRepository(createBrowserStore()).loadSettings(), isSystemDark());
