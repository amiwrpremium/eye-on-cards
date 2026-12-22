import { randomInt, type Random } from './random.ts';
import { QUESTION_SCHEDULE, type QuestionSchedule } from './rules.ts';

/**
 * Plans when questions are asked. Each number is how many cards have been
 * dealt when that question comes, in increasing order.
 */
export function planQuestions(
  totalCards: number,
  random: Random,
  schedule: QuestionSchedule = QUESTION_SCHEDULE,
): readonly number[] {
  const positions: number[] = [];
  for (
    let position = schedule.firstAfter;
    position <= totalCards;
    position += randomInt(random, schedule.minGap, schedule.maxGap)
  ) {
    positions.push(position);
  }
  return positions;
}
