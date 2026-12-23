import { describe, expect, test } from 'bun:test';

import { mulberry32 } from './random.ts';
import {
  DEFAULT_ROUND_CONFIG,
  FIRST_QUESTION_OPTIONS,
  FREQUENCY_OPTIONS,
  QUESTION_GAPS,
  QUESTION_GAP_RANGE,
  questionSchedule,
  type Frequency,
} from './rules.ts';
import { planQuestions } from './schedule.ts';

const NORMAL = questionSchedule(DEFAULT_ROUND_CONFIG);

function scheduleFor(frequency: Frequency, firstQuestion = 8) {
  const { min, max } = QUESTION_GAPS[frequency];
  return questionSchedule({ ...DEFAULT_ROUND_CONFIG, firstQuestion, minGap: min, maxGap: max });
}

describe('planQuestions', () => {
  test.each(FIRST_QUESTION_OPTIONS)('starts after the first %p cards', (firstQuestion) => {
    expect(planQuestions(52, mulberry32(1), scheduleFor('normal', firstQuestion))[0]).toBe(
      firstQuestion,
    );
  });

  test.each(FREQUENCY_OPTIONS)(
    'spaces %s questions within its range, inside the shoe',
    (frequency) => {
      const schedule = scheduleFor(frequency);
      for (let seed = 0; seed < 200; seed += 1) {
        const positions = planQuestions(208, mulberry32(seed), schedule);
        for (let index = 1; index < positions.length; index += 1) {
          const gap = positions[index]! - positions[index - 1]!;
          expect(gap).toBeGreaterThanOrEqual(schedule.minGap);
          expect(gap).toBeLessThanOrEqual(schedule.maxGap);
        }
        expect(positions.at(-1)!).toBeLessThanOrEqual(208);
      }
    },
  );

  test.each([
    [52, 11, 13],
    [104, 24, 26],
    [156, 37, 39],
    [208, 50, 52],
  ])('asks about the expected number of questions for %p cards', (cards, low, high) => {
    let total = 0;
    const runs = 400;
    for (let seed = 0; seed < runs; seed += 1) {
      total += planQuestions(cards, mulberry32(seed), NORMAL).length;
    }
    const average = total / runs;
    expect(average).toBeGreaterThanOrEqual(low);
    expect(average).toBeLessThanOrEqual(high);
  });

  test('asks more often when questions come often', () => {
    const often = planQuestions(104, mulberry32(3), scheduleFor('often')).length;
    const rarely = planQuestions(104, mulberry32(3), scheduleFor('rarely')).length;
    expect(often).toBeGreaterThan(rarely * 2);
  });

  test('has no questions when the shoe is shorter than the first question', () => {
    expect(planQuestions(7, mulberry32(1), NORMAL)).toEqual([]);
  });

  test('asks after every card with the smallest gap', () => {
    const every = QUESTION_GAP_RANGE.min;
    const schedule = { firstAfter: 3, minGap: every, maxGap: every };
    expect(planQuestions(8, mulberry32(1), schedule)).toEqual([3, 4, 5, 6, 7, 8]);
  });

  test('uses a custom schedule', () => {
    expect(planQuestions(10, () => 0, { firstAfter: 2, minGap: 4, maxGap: 4 })).toEqual([2, 6, 10]);
  });
});
