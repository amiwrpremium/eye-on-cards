import { parseBestScores, type BestScores } from '../domain/best-scores.ts';
import { parseSettings, type Settings } from '../domain/settings.ts';
import type { KeyValueStore } from './ports.ts';

/** Storage keys carry a version so a future format can migrate old data. */
export const STORAGE_KEYS = {
  settings: 'eye-on-cards:settings:v1',
  bestScores: 'eye-on-cards:best-scores:v3',
  /**
   * Older scores, newest first, read until new ones are saved: version 2 kept
   * no question types, version 1 only decks and speed.
   */
  legacyBestScores: ['eye-on-cards:best-scores:v2', 'eye-on-cards:best-scores:v1'],
} as const;

/** Saved settings and best scores. Everything stays on the device. */
export interface PreferencesRepository {
  loadSettings(): Settings;
  saveSettings(settings: Settings): void;
  loadBestScores(): BestScores;
  saveBestScores(scores: BestScores): void;
  clearBestScores(): void;
}

function readJson(store: KeyValueStore, key: string): unknown {
  const raw = store.get(key);
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function createPreferencesRepository(store: KeyValueStore): PreferencesRepository {
  return {
    loadSettings: () => parseSettings(readJson(store, STORAGE_KEYS.settings)),
    saveSettings: (settings) => {
      store.set(STORAGE_KEYS.settings, JSON.stringify(settings));
    },
    loadBestScores: () => {
      const keys = [STORAGE_KEYS.bestScores, ...STORAGE_KEYS.legacyBestScores];
      const saved = keys.map((key) => readJson(store, key)).find((value) => value !== null);
      return parseBestScores(saved);
    },
    saveBestScores: (scores) => {
      store.set(STORAGE_KEYS.bestScores, JSON.stringify(scores));
    },
    clearBestScores: () => {
      for (const key of [STORAGE_KEYS.bestScores, ...STORAGE_KEYS.legacyBestScores]) {
        store.remove(key);
      }
    },
  };
}
