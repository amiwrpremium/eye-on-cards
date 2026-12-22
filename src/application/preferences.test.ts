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
    preferences.saveBestScores({ '2-fast-8-normal': 75 });
    expect(preferences.loadBestScores()).toEqual({ '2-fast-8-normal': 75 });
    preferences.clearBestScores();
    expect(store.get(STORAGE_KEYS.bestScores)).toBeNull();
    expect(preferences.loadBestScores()).toEqual({});
  });

  test('carries version 1 best scores over until new ones are saved', () => {
    const store = new MemoryStore();
    store.set(STORAGE_KEYS.legacyBestScores, JSON.stringify({ '1-normal': 84 }));
    const preferences = createPreferencesRepository(store);
    expect(preferences.loadBestScores()).toEqual({ '1-normal-8-normal': 84 });
    preferences.saveBestScores({ '1-fast-8-normal': 50 });
    expect(preferences.loadBestScores()).toEqual({ '1-fast-8-normal': 50 });
    preferences.clearBestScores();
    expect(store.get(STORAGE_KEYS.legacyBestScores)).toBeNull();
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
