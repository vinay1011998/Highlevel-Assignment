import { describe, expect, it } from 'vitest'
import { bucket, compareByPriority, priorityOf, score } from './priority'
import type { Deal } from './types'

const NOW = new Date('2026-12-04T00:00:00.000Z').getTime()

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'd1',
    company: 'ABC Corp',
    ownerId: 'r1',
    stage: 'new_lead',
    type: 'new',
    segment: 'smb',
    amount: 50_000, // min of AMOUNT_RANGE -> amountScore 0
    licenses: 5,
    lastActivityAt: new Date(NOW).toISOString(), // today -> stalenessScore 0
    createdAt: new Date(NOW).toISOString(),
    updatedAt: new Date(NOW).toISOString(),
    version: 1,
    ...overrides,
  }
}

describe('score', () => {
  it('scores the weakest deal (new/smb/min-amount/fresh) at 0', () => {
    expect(score(makeDeal(), NOW)).toBe(0)
  })

  it('scores the strongest deal (renewal/enterprise/max-amount/stale) at 1', () => {
    const deal = makeDeal({
      type: 'renewal',
      segment: 'enterprise',
      amount: 10_000_000, // max of AMOUNT_RANGE
      lastActivityAt: new Date(NOW - 400 * 24 * 60 * 60 * 1000).toISOString(), // beyond horizon
    })
    expect(score(deal, NOW)).toBe(1)
  })

  it('weights renewal type at 0.40', () => {
    const deal = makeDeal({ type: 'renewal' })
    expect(score(deal, NOW)).toBeCloseTo(0.4, 5)
  })

  it('weights enterprise segment at 0.20', () => {
    const deal = makeDeal({ segment: 'enterprise' })
    expect(score(deal, NOW)).toBeCloseTo(0.2, 5)
  })

  it('weights amount at 0.25 of its normalized position in the range', () => {
    const deal = makeDeal({ amount: 5_025_000 }) // midpoint of AMOUNT_RANGE -> amountScore 0.5
    expect(score(deal, NOW)).toBeCloseTo(0.125, 5)
  })

  it('weights staleness at 0.15 of its normalized position against the horizon', () => {
    const halfHorizonAgo = NOW - (365 / 2) * 24 * 60 * 60 * 1000
    const deal = makeDeal({ lastActivityAt: new Date(halfHorizonAgo).toISOString() })
    expect(score(deal, NOW)).toBeCloseTo(0.075, 2)
  })
})

describe('bucket', () => {
  it('buckets >= 0.75 as P0', () => {
    expect(bucket(0.75)).toBe('P0')
    expect(bucket(1)).toBe('P0')
  })

  it('buckets >= 0.50 and < 0.75 as P1', () => {
    expect(bucket(0.5)).toBe('P1')
    expect(bucket(0.74)).toBe('P1')
  })

  it('buckets >= 0.25 and < 0.50 as P2', () => {
    expect(bucket(0.25)).toBe('P2')
    expect(bucket(0.49)).toBe('P2')
  })

  it('buckets < 0.25 as P3', () => {
    expect(bucket(0)).toBe('P3')
    expect(bucket(0.24)).toBe('P3')
  })
})

describe('priorityOf', () => {
  it('pairs the fine score with its bucket', () => {
    const deal = makeDeal({ type: 'renewal', segment: 'enterprise' })
    const priority = priorityOf(deal, NOW)
    expect(priority.score).toBeCloseTo(0.6, 5)
    expect(priority.bucket).toBe('P1')
  })
})

describe('compareByPriority', () => {
  it('sorts higher score first', () => {
    const weak = makeDeal({ id: 'weak' })
    const strong = makeDeal({ id: 'strong', type: 'renewal', segment: 'enterprise' })
    expect(compareByPriority(strong, weak, NOW)).toBeLessThan(0)
    expect(compareByPriority(weak, strong, NOW)).toBeGreaterThan(0)
  })

  it('tiebreaks equal scores by later stage winning', () => {
    const earlier = makeDeal({ id: 'earlier', stage: 'new_lead' })
    const later = makeDeal({ id: 'later', stage: 'negotiation' })
    expect(score(earlier, NOW)).toBe(score(later, NOW))
    expect(compareByPriority(later, earlier, NOW)).toBeLessThan(0)
    expect(compareByPriority(earlier, later, NOW)).toBeGreaterThan(0)
  })

  it('returns 0 for identical score and stage', () => {
    const a = makeDeal({ id: 'a' })
    const b = makeDeal({ id: 'b' })
    expect(compareByPriority(a, b, NOW)).toBe(0)
  })
})
