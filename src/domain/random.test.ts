import { describe, expect, test } from 'bun:test';

import { mulberry32, pickOne, randomInt, secureSeed } from './random.ts';

describe('mulberry32', () => {
  test('is deterministic for a seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const first = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(first);
  });

  test('differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  test('stays in [0, 1)', () => {
    const random = mulberry32(7);
    for (let index = 0; index < 10_000; index += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  test('is roughly uniform', () => {
    const random = mulberry32(2026);
    const buckets = [0, 0, 0, 0];
    for (let index = 0; index < 40_000; index += 1) {
      const bucket = Math.floor(random() * 4);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(9500);
      expect(count).toBeLessThan(10_500);
    }
  });
});

describe('secureSeed', () => {
  test('uses the given crypto source', () => {
    const fake = {
      getRandomValues<T extends ArrayBufferView | null>(array: T): T {
        if (array instanceof Uint32Array) {
          array[0] = 123;
        }
        return array;
      },
    };
    expect(secureSeed(fake)).toBe(123);
  });

  test('returns a 32-bit unsigned integer by default', () => {
    const seed = secureSeed();
    expect(Number.isSafeInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(2 ** 32);
  });
});

describe('randomInt', () => {
  test('covers both ends of the range', () => {
    const random = mulberry32(3);
    const seen = new Set<number>();
    for (let index = 0; index < 500; index += 1) {
      seen.add(randomInt(random, 3, 5));
    }
    expect([...seen].toSorted((a, b) => a - b)).toEqual([3, 4, 5]);
  });

  test('works for a single value', () => {
    expect(randomInt(() => 0.99, 4, 4)).toBe(4);
  });

  test.each([
    [5, 3],
    [1.5, 3],
    [1, 2.5],
  ])('rejects the range [%p, %p]', (min, max) => {
    expect(() => randomInt(Math.random, min, max)).toThrow(RangeError);
  });
});

describe('pickOne', () => {
  test('picks by position', () => {
    expect(pickOne(() => 0, ['a', 'b', 'c'])).toBe('a');
    expect(pickOne(() => 0.5, ['a', 'b', 'c'])).toBe('b');
    expect(pickOne(() => 0.999, ['a', 'b', 'c'])).toBe('c');
  });

  test('rejects an empty list', () => {
    expect(() => pickOne(Math.random, [])).toThrow(RangeError);
  });
});
