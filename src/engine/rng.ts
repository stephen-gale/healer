// Seeded random numbers (mulberry32). The generator's state is a plain number kept in the game state,
// so the engine stays pure: the same seed and the same inputs always play out the same way.

/** Advances the generator: returns a number in [0, 1) and the next state. */
export function next(state: number): [number, number] {
  const t = (state + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), t | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
  return [((r ^ (r >>> 14)) >>> 0) / 4294967296, t];
}

/** Anything that carries a generator state. */
export interface Seeded { rng: number }

/** A number in [min, max), advancing the holder's generator. Only call on a state you own (a clone). */
export function roll(s: Seeded, min = 0, max = 1): number {
  const [v, n] = next(s.rng);
  s.rng = n;
  return min + v * (max - min);
}

/** A random element of a non-empty list, advancing the holder's generator. */
export function pick<T>(s: Seeded, list: readonly T[]): T {
  return list[Math.floor(roll(s) * list.length)];
}

/** A fresh seed for a new run. */
export const newSeed = () => (Math.random() * 2 ** 32) >>> 0;
