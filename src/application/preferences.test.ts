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
    preferences.saveBestScores({ '2-800-8-3-5-mixed-3000-75': 75 });
    expect(preferences.loadBestScores()).toEqual({ '2-800-8-3-5-mixed-3000-75': 75 });
    preferences.clearBestScores();
    expect(store.get(STORAGE_KEYS.bestScores)).toBeNull();
    expect(preferences.loadBestScores()).toEqual({});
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
