import { describe, expect, it } from 'vitest'
import { priorityOf } from '../utils/priority'
import { CONFIG } from './chaosConfig'
import { seedDatabase } from './seed'

const NOW = new Date('2026-12-04T00:00:00.000Z').getTime()

describe('seedDatabase', () => {
  it('is deterministic for a given seed', () => {
    const a = seedDatabase(42, 500, NOW)
    const b = seedDatabase(42, 500, NOW)
    expect(a).toEqual(b)
  })

  it('produces different deals for a different seed', () => {
    const a = seedDatabase(1, 500, NOW)
    const b = seedDatabase(2, 500, NOW)
    expect(a.deals).not.toEqual(b.deals)
  })

  it('creates exactly REPS reps split lead/senior/intern per LEVELS', () => {
    const { reps } = seedDatabase(1, 100, NOW)
    expect(reps).toHaveLength(CONFIG.REPS)
    expect(reps.filter((r) => r.level === 'lead')).toHaveLength(CONFIG.LEVELS.lead)
    expect(reps.filter((r) => r.level === 'senior')).toHaveLength(CONFIG.LEVELS.senior)
    expect(reps.filter((r) => r.level === 'intern')).toHaveLength(CONFIG.LEVELS.intern)
  })

  it('creates exactly `count` deals, each owned by a seeded rep', () => {
    const { reps, deals } = seedDatabase(1, 1000, NOW)
    const repIds = new Set(reps.map((r) => r.id))
    expect(deals).toHaveLength(1000)
    for (const deal of deals) {
      expect(repIds.has(deal.ownerId)).toBe(true)
    }
  })

  it('keeps amount and licenses within configured ranges', () => {
    const { deals } = seedDatabase(7, 2000, NOW)
    for (const deal of deals) {
      expect(deal.amount).toBeGreaterThanOrEqual(CONFIG.AMOUNT_RANGE[0])
      expect(deal.amount).toBeLessThanOrEqual(CONFIG.AMOUNT_RANGE[1])
      expect(deal.licenses).toBeGreaterThanOrEqual(CONFIG.LICENSE_RANGE[0])
      expect(deal.licenses).toBeLessThanOrEqual(CONFIG.LICENSE_RANGE[1])
    }
  })

  it('stratifies priority so leads hold more P0 deals than interns', () => {
    const { reps, deals } = seedDatabase(3, 4000, NOW)
    const levelById = new Map(reps.map((r) => [r.id, r.level]))
    const p0ByLevel = { lead: 0, senior: 0, intern: 0 }
    const totalByLevel = { lead: 0, senior: 0, intern: 0 }
    for (const deal of deals) {
      const level = levelById.get(deal.ownerId)!
      totalByLevel[level] += 1
      if (priorityOf(deal, NOW).bucket === 'P0') p0ByLevel[level] += 1
    }
    const p0Rate = (level: 'lead' | 'senior' | 'intern') => p0ByLevel[level] / totalByLevel[level]
    expect(p0Rate('lead')).toBeGreaterThan(p0Rate('intern'))
  })

  it('stratifies segment so interns hold more smb deals than leads', () => {
    const { reps, deals } = seedDatabase(3, 4000, NOW)
    const levelById = new Map(reps.map((r) => [r.id, r.level]))
    const smbByLevel = { lead: 0, senior: 0, intern: 0 }
    const totalByLevel = { lead: 0, senior: 0, intern: 0 }
    for (const deal of deals) {
      const level = levelById.get(deal.ownerId)!
      totalByLevel[level] += 1
      if (deal.segment === 'smb') smbByLevel[level] += 1
    }
    const smbRate = (level: 'lead' | 'senior' | 'intern') => smbByLevel[level] / totalByLevel[level]
    expect(smbRate('intern')).toBeGreaterThan(smbRate('lead'))
  })

  it('spreads deals across all stages', () => {
    const { deals } = seedDatabase(1, 5000, NOW)
    const stagesSeen = new Set(deals.map((d) => d.stage))
    expect(stagesSeen.size).toBe(7)
  })
})
