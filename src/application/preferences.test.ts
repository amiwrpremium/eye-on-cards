import { describe, expect, test } from 'bun:test';

import { MemoryStore } from '../../test/support/fakes.ts';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings.ts';
import { STORAGE_KEYS, createPreferencesRepository } from './preferences.ts';

describe('preferences', () => {
  test('returns defaults when nothing is saved', () => {
    const preferences = createPreferencesRepository(new MemoryStore());
    expect(preferences.loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(preferences.loadBestScores()).toEqual({});
  });

  test('saves and loads settings', () => {
    const store = new MemoryStore();
    const preferences = createPreferencesRepository(store);
    const settings: Settings = { ...DEFAULT_SETTINGS, theme: 'dark', sound: false };
    preferences.saveSettings(settings);
    expect(createPreferencesRepository(store).loadSettings()).toEqual(settings);
  });

  test('saves, loads and clears best scores', () => {
    const store = new MemoryStore();
    const preferences = createPreferencesRepository(store);
    preferences.saveBestScores({ '2-800-8-3-5-mixed': 75 });
    expect(preferences.loadBestScores()).toEqual({ '2-800-8-3-5-mixed': 75 });
    preferences.clearBestScores();
    expect(store.get(STORAGE_KEYS.bestScores)).toBeNull();
    expect(preferences.loadBestScores()).toEqual({});
  });

  test.each([
    ['eye-on-cards:best-scores:v3', { '1-normal-8-normal-counts': 84 }],
    ['eye-on-cards:best-scores:v2', { '1-normal-8-normal': 84 }],
    ['eye-on-cards:best-scores:v1', { '1-normal': 84 }],
  ])('starts fresh instead of reading scores saved as %s', (key, saved) => {
    const store = new MemoryStore();
    store.set(key, JSON.stringify(saved));
    const preferences = createPreferencesRepository(store);
    expect(preferences.loadBestScores()).toEqual({});
  });

  test('removes older scores when new ones are saved', () => {
    const store = new MemoryStore();
    for (const key of STORAGE_KEYS.retiredBestScores) {
      store.set(key, JSON.stringify({ '1-normal': 84 }));
    }
    createPreferencesRepository(store).saveBestScores({ '1-800-8-3-5-counts': 50 });
    expect(STORAGE_KEYS.retiredBestScores.map((key) => store.get(key))).toEqual([null, null, null]);
  });

  test('removes older scores when scores are cleared', () => {
    const store = new MemoryStore();
    store.set('eye-on-cards:best-scores:v3', JSON.stringify({ '1-normal-8-normal-counts': 84 }));
    createPreferencesRepository(store).clearBestScores();
    expect(store.get('eye-on-cards:best-scores:v3')).toBeNull();
  });

  test('survives corrupt saved data', () => {
    const store = new MemoryStore();
    store.set(STORAGE_KEYS.settings, '{not json');
    store.set(STORAGE_KEYS.bestScores, '"just a string"');
    const preferences = createPreferencesRepository(store);
    expect(preferences.loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(preferences.loadBestScores()).toEqual({});
  });
});
