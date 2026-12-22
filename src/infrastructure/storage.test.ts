import { describe, expect, test } from 'bun:test';

import { createBrowserStore, createMemoryStore } from './storage.ts';

function blocked(): never {
  throw new DOMException('blocked', 'SecurityError');
}

const throwingStorage: Storage = {
  length: 0,
  clear: blocked,
  getItem: blocked,
  key: blocked,
  removeItem: blocked,
  setItem: blocked,
};

describe('createMemoryStore', () => {
  test('sets, gets and removes values', () => {
    const store = createMemoryStore();
    expect(store.get('a')).toBeNull();
    store.set('a', '1');
    expect(store.get('a')).toBe('1');
    store.remove('a');
    expect(store.get('a')).toBeNull();
  });
});

describe('createBrowserStore', () => {
  test('uses localStorage', () => {
    const store = createBrowserStore();
    store.set('key', 'value');
    expect(localStorage.getItem('key')).toBe('value');
    expect(store.get('key')).toBe('value');
    store.remove('key');
    expect(localStorage.getItem('key')).toBeNull();
  });

  test('falls back to memory when storage calls throw', () => {
    const store = createBrowserStore(() => throwingStorage);
    store.set('key', 'value');
    expect(store.get('key')).toBe('value');
    store.remove('key');
    expect(store.get('key')).toBeNull();
  });

  test('falls back to memory when storage itself is blocked', () => {
    const store = createBrowserStore(blocked);
    store.set('key', 'value');
    expect(store.get('key')).toBe('value');
  });
});
