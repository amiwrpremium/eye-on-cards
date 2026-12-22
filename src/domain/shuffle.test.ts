import { describe, expect, test } from 'bun:test';

import { mulberry32 } from './random.ts';
import { shuffle } from './shuffle.ts';

describe('shuffle', () => {
  test('keeps every item', () => {
    const items = Array.from({ length: 52 }, (_, index) => index);
    const result = shuffle(items, mulberry32(1));
    expect(result.toSorted((a, b) => a - b)).toEqual(items);
  });

  test('does not change the input', () => {
    const items = [1, 2, 3, 4];
    shuffle(items, mulberry32(1));
    expect(items).toEqual([1, 2, 3, 4]);
  });

  test('is repeatable for a seed and changes the order', () => {
    const items = Array.from({ length: 20 }, (_, index) => index);
    const first = shuffle(items, mulberry32(9));
    expect(shuffle(items, mulberry32(9))).toEqual(first);
    expect(first).not.toEqual(items);
  });

  test('handles empty and single-item lists', () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle(['only'], mulberry32(1))).toEqual(['only']);
  });

  test('puts each item in each position about equally often', () => {
    const random = mulberry32(5);
    const counts = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const runs = 30_000;
    for (let run = 0; run < runs; run += 1) {
      for (const [position, item] of shuffle([0, 1, 2], random).entries()) {
        const row = counts[item]!;
        row[position] = row[position]! + 1;
      }
    }
    for (const row of counts) {
      for (const count of row) {
        expect(Math.abs(count - runs / 3)).toBeLessThan(runs * 0.02);
      }
    }
  });
});
