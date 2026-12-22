import { describe, expect, test } from 'bun:test';

import { createSecureRandom, mulberry32, pickOne, randomInt } from './random.ts';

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

describe('createSecureRandom', () => {
  test('turns each 32-bit draw into a number in [0, 1)', () => {
    const draws = [0, 2 ** 31, 2 ** 32 - 1];
    const fake = {
      getRandomValues<T extends ArrayBufferView | null>(array: T): T {
        if (array instanceof Uint32Array) {
          array[0] = draws.shift() ?? 0;
        }
        return array;
      },
    };
    const random = createSecureRandom(fake);
    expect([random(), random()]).toEqual([0, 0.5]);
    expect(random()).toBeLessThan(1);
  });

  test('draws fresh values from the platform by default', () => {
    const random = createSecureRandom();
    const values = new Set(Array.from({ length: 20 }, () => random()));
    expect(values.size).toBe(20);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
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
