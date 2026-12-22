import { describe, expect, test } from 'bun:test';

import { mulberry32 } from './random.ts';
import { QUESTION_SCHEDULE } from './rules.ts';
import { planQuestions } from './schedule.ts';

describe('planQuestions', () => {
  test('starts after the first 8 cards', () => {
    expect(planQuestions(52, mulberry32(1))[0]).toBe(8);
  });

  test('spaces questions 3 to 5 cards apart and stays inside the shoe', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const positions = planQuestions(156, mulberry32(seed));
      for (let index = 1; index < positions.length; index += 1) {
        const gap = positions[index]! - positions[index - 1]!;
        expect(gap).toBeGreaterThanOrEqual(QUESTION_SCHEDULE.minGap);
        expect(gap).toBeLessThanOrEqual(QUESTION_SCHEDULE.maxGap);
      }
      expect(positions.at(-1)!).toBeLessThanOrEqual(156);
    }
  });

  test.each([
    [52, 10, 12],
    [104, 23, 25],
    [156, 36, 38],
  ])('asks about the expected number of questions for %p cards', (cards, low, high) => {
    let total = 0;
    const runs = 400;
    for (let seed = 0; seed < runs; seed += 1) {
      total += planQuestions(cards, mulberry32(seed)).length;
    }
    const average = total / runs;
    expect(average).toBeGreaterThanOrEqual(low);
    expect(average).toBeLessThanOrEqual(high);
  });

  test('has no questions when the shoe is shorter than the first question', () => {
    expect(planQuestions(7, mulberry32(1))).toEqual([]);
  });

  test('uses a custom schedule', () => {
    const positions = planQuestions(10, () => 0, {
      firstAfter: 2,
      minGap: 4,
      maxGap: 4,
      skipRecent: 0,
    });
    expect(positions).toEqual([2, 6, 10]);
  });
});
