import { randomInt, type Random } from './random.ts';

/** Fisher–Yates shuffle. Returns a new array; the input is left as it was. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapWith = randomInt(random, 0, index);
    const item = result[index] as T;
    result[index] = result[swapWith] as T;
    result[swapWith] = item;
  }
  return result;
}
