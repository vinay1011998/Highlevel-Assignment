// Deterministic PRNG (mulberry32) so seeding and chaos simulation are
// reproducible under tests — same seed always yields the same sequence.
export type Rng = () => number // uniform [0, 1)

export function createRng(seed: number): Rng {
  let state = seed >>> 0
  return function mulberry32() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Integer in [min, max], inclusive on both ends.
export function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min
}

// Float in [min, max).
export function randFloat(rng: Rng, min: number, max: number): number {
  return rng() * (max - min) + min
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

export function chance(rng: Rng, probability: number): boolean {
  return rng() < probability
}

// Weighted pick: weights need not sum to 1.
export function weightedPick<T>(rng: Rng, entries: ReadonlyArray<readonly [T, number]>): T {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  let roll = rng() * total
  for (const [value, weight] of entries) {
    roll -= weight
    if (roll <= 0) return value
  }
  return entries[entries.length - 1][0]
}
