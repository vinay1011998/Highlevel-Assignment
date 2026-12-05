import { describe, expect, it } from 'vitest'
import { matchesFilter } from './dealFilter'
import type { Deal } from './types'

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'd1',
    company: 'Orbit Corp',
    ownerId: 'rep-1',
    stage: 'new_lead',
    type: 'new',
    segment: 'smb',
    amount: 100_000,
    licenses: 10,
    lastActivityAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
    ...overrides,
  }
}

describe('matchesFilter', () => {
  it('matches everything when the filter is empty', () => {
    expect(matchesFilter(makeDeal(), {})).toBe(true)
  })

  it('filters by ownerId', () => {
    const deal = makeDeal({ ownerId: 'rep-2' })
    expect(matchesFilter(deal, { ownerId: 'rep-2' })).toBe(true)
    expect(matchesFilter(deal, { ownerId: 'rep-1' })).toBe(false)
  })

  it('filters by stage', () => {
    const deal = makeDeal({ stage: 'negotiation' })
    expect(matchesFilter(deal, { stages: ['negotiation'] })).toBe(true)
    expect(matchesFilter(deal, { stages: ['lost'] })).toBe(false)
  })

  it('matches ANY of several selected stages', () => {
    const deal = makeDeal({ stage: 'negotiation' })
    expect(matchesFilter(deal, { stages: ['negotiation', 'won'] })).toBe(true)
    expect(matchesFilter(deal, { stages: ['contacted', 'won'] })).toBe(false)
  })

  it('filters by type', () => {
    const deal = makeDeal({ type: 'renewal' })
    expect(matchesFilter(deal, { type: 'renewal' })).toBe(true)
    expect(matchesFilter(deal, { type: 'new' })).toBe(false)
  })

  it('filters by segment', () => {
    const deal = makeDeal({ segment: 'enterprise' })
    expect(matchesFilter(deal, { segment: 'enterprise' })).toBe(true)
    expect(matchesFilter(deal, { segment: 'smb' })).toBe(false)
  })

  it('filters by case-insensitive company search', () => {
    const deal = makeDeal({ company: 'Orbit Corp' })
    expect(matchesFilter(deal, { search: 'orb' })).toBe(true)
    expect(matchesFilter(deal, { search: 'ZZZ' })).toBe(false)
  })

  it('requires every provided criterion to match', () => {
    const deal = makeDeal({ ownerId: 'rep-1', stage: 'negotiation', type: 'renewal', segment: 'enterprise' })
    expect(
      matchesFilter(deal, { ownerId: 'rep-1', stages: ['negotiation'], type: 'renewal', segment: 'enterprise' }),
    ).toBe(true)
    expect(matchesFilter(deal, { ownerId: 'rep-1', stages: ['lost'] })).toBe(false)
  })
})
