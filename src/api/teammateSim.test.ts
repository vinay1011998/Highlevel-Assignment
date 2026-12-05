import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal, Salesperson } from '../utils/types'
import { CONFIG } from './chaosConfig'
import type { DealEvent } from './events'
import { createFakeApi } from './fakeApi'
import { createRng } from './rng'
import { startTeammateSim } from './teammateSim'

const REPS: Salesperson[] = [{ id: 'rep-1', name: 'Asha', avatar: 'AS', level: 'senior' }]

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'deal-x',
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

function makeApi(count: number) {
  const deals = Array.from({ length: count }, (_, i) => makeDeal({ id: `d${i}` }))
  return createFakeApi({ reps: REPS, deals }, { now: () => Date.now(), delay: () => Promise.resolve() })
}

describe('startTeammateSim', () => {
  const originalBulkChance = CONFIG.TEAMMATE_BULK_CHANCE

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    CONFIG.TEAMMATE_BULK_CHANCE = originalBulkChance
  })

  it('emits exactly one event per interval tick, and none after stopping', () => {
    const api = makeApi(10)
    const events: DealEvent[] = []
    api.subscribe((e) => events.push(e))

    const stop = startTeammateSim(api, REPS, { rng: createRng(1), intervalMs: 1000 })

    vi.advanceTimersByTime(3000)
    expect(events).toHaveLength(3)

    stop()
    vi.advanceTimersByTime(5000)
    expect(events).toHaveLength(3)
  })

  it('a bulk tick touches multiple deals and emits a single grouped event', () => {
    CONFIG.TEAMMATE_BULK_CHANCE = 1 // force the bulk branch every tick
    const api = makeApi(20)
    const events: DealEvent[] = []
    api.subscribe((e) => events.push(e))

    const stop = startTeammateSim(api, REPS, { rng: createRng(1), intervalMs: 1000 })
    vi.advanceTimersByTime(1000)
    stop()

    expect(events).toHaveLength(1)
    expect(events[0].kind).toBe('bulk')
    expect(events[0].dealIds.length).toBeGreaterThan(1)
  })

  it('a single-deal tick emits an "updated" event for exactly that deal', () => {
    CONFIG.TEAMMATE_BULK_CHANCE = 0 // force the single-deal branch every tick
    const api = makeApi(10)
    const events: DealEvent[] = []
    api.subscribe((e) => events.push(e))

    const stop = startTeammateSim(api, REPS, { rng: createRng(1), intervalMs: 1000 })
    vi.advanceTimersByTime(1000)
    stop()

    expect(events).toHaveLength(1)
    expect(events[0].kind).toBe('updated')
    expect(events[0].dealIds).toHaveLength(1)
  })

  it('picks up a live change to CONFIG.TEAMMATE_INTERVAL_MS without restarting (Chaos Panel)', () => {
    const originalInterval = CONFIG.TEAMMATE_INTERVAL_MS
    CONFIG.TEAMMATE_INTERVAL_MS = 1000
    const api = makeApi(10)
    const events: DealEvent[] = []
    api.subscribe((e) => events.push(e))

    // No intervalMs override here — reads CONFIG fresh on every reschedule.
    const stop = startTeammateSim(api, REPS, { rng: createRng(1) })

    vi.advanceTimersByTime(1000) // one tick at the original cadence
    const countAtSlowCadence = events.length
    expect(countAtSlowCadence).toBe(1)

    CONFIG.TEAMMATE_INTERVAL_MS = 50 // tighten the cadence mid-run
    vi.advanceTimersByTime(2000)
    // At the old 1000ms cadence, 2000ms would add ~2 ticks. A tight lower
    // bound here can only be explained by the faster cadence having kicked in.
    expect(events.length - countAtSlowCadence).toBeGreaterThan(20)

    stop()
    CONFIG.TEAMMATE_INTERVAL_MS = originalInterval
  })
})
