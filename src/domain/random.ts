/**
 * Random numbers. The game never calls `Math.random` directly: it takes a
 * {@link Random}. Real rounds use the secure generator; tests use a seeded
 * one to replay an exact shuffle.
 * @module
 */

/** Returns a float in [0, 1), like `Math.random`. */
export type Random = () => number;

const UINT32_RANGE = 2 ** 32;

/** Small, fast, seedable generator (mulberry32). Good enough for shuffling cards. */
export function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/**
 * Every draw comes straight from the platform's secure generator. Unlike a
 * seeded generator, there is no small seed to recover from the first few
 * cards, so the rest of the shoe can't be predicted.
 */
export function createSecureRandom(
  crypto: Pick<Crypto, 'getRandomValues'> = globalThis.crypto,
): Random {
  const buffer = new Uint32Array(1);
  return () => {
    crypto.getRandomValues(buffer);
    return (buffer[0] ?? 0) / UINT32_RANGE;
  };
}

/** Integer in [min, max], both ends included. */
export function randomInt(random: Random, min: number, max: number): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) {
    throw new RangeError(`Invalid range [${min}, ${max}]`);
  }
  return min + Math.floor(random() * (max - min + 1));
}

/** One item picked uniformly from a non-empty list. */
export function pickOne<T>(random: Random, items: readonly T[]): T {
  if (items.length === 0) {
    throw new RangeError('Cannot pick from an empty list');
  }
  return items[randomInt(random, 0, items.length - 1)] as T;
}
