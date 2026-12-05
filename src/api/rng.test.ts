import { describe, expect, it } from 'vitest'
import { chance, createRng, randInt, weightedPick } from './rng'

describe('createRng', () => {
  it('is deterministic for a given seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    const seqA = Array.from({ length: 10 }, () => a())
    const seqB = Array.from({ length: 10 }, () => b())
    expect(seqA).toEqual(seqB)
  })

  it('produces different sequences for different seeds', () => {
    const a = createRng(1)
    const b = createRng(2)
    expect(a()).not.toBe(b())
  })

  it('stays within [0, 1)', () => {
    const rng = createRng(7)
    for (let i = 0; i < 1000; i++) {
      const value = rng()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('randInt', () => {
  it('stays within the inclusive bounds', () => {
    const rng = createRng(3)
    for (let i = 0; i < 500; i++) {
      const value = randInt(rng, 5, 8)
      expect(value).toBeGreaterThanOrEqual(5)
      expect(value).toBeLessThanOrEqual(8)
    }
  })
})

describe('chance', () => {
  it('is deterministic given the same seed and probability', () => {
    const rngA = createRng(99)
    const rngB = createRng(99)
    const resultsA = Array.from({ length: 20 }, () => chance(rngA, 0.1))
    const resultsB = Array.from({ length: 20 }, () => chance(rngB, 0.1))
    expect(resultsA).toEqual(resultsB)
  })
})

describe('weightedPick', () => {
  it('only ever returns entries with positive weight', () => {
    const rng = createRng(11)
    for (let i = 0; i < 200; i++) {
      const value = weightedPick(rng, [
        ['a', 1],
        ['b', 0],
        ['c', 3],
      ])
      expect(['a', 'c']).toContain(value)
    }
  })
})
