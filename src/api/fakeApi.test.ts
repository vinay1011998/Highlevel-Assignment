import { beforeEach, describe, expect, it } from 'vitest'
import type { Deal, Salesperson } from '../utils/types'
import { CONFIG } from './chaosConfig'
import { createFakeApi, DealMoveRejectedError, DealNotFoundError } from './fakeApi'
import { createRng, type Rng } from './rng'
import type { SeedResult } from './seed'

const NOW = new Date('2026-12-04T00:00:00.000Z').getTime()
const instantDelay = () => Promise.resolve()

function scriptedRng(values: number[]): Rng {
  let i = 0
  return () => values[Math.min(i++, values.length - 1)]
}

function makeDeal(overrides: Partial<Deal>): Deal {
  return {
    id: 'deal-x',
    company: 'Orbit Corp',
    ownerId: 'rep-1',
    stage: 'new_lead',
    type: 'new',
    segment: 'smb',
    amount: 100_000,
    licenses: 10,
    lastActivityAt: new Date(NOW).toISOString(),
    createdAt: new Date(NOW).toISOString(),
    updatedAt: new Date(NOW).toISOString(),
    version: 1,
    ...overrides,
  }
}

const REPS: Salesperson[] = [{ id: 'rep-1', name: 'Asha', avatar: 'AS', level: 'senior' }]

function seedOf(deals: Deal[]): SeedResult {
  return { reps: REPS, deals }
}

describe('fakeApi.list', () => {
  const deals: Deal[] = [
    makeDeal({ id: 'd1', company: 'Alpha', stage: 'new_lead', type: 'new', segment: 'smb', amount: 100_000 }),
    makeDeal({ id: 'd2', company: 'Beta', stage: 'negotiation', type: 'renewal', segment: 'enterprise', amount: 9_000_000 }),
    makeDeal({ id: 'd3', company: 'Gamma', stage: 'negotiation', type: 'new', segment: 'smb', amount: 500_000 }),
    makeDeal({ id: 'd4', company: 'Delta', stage: 'lost', type: 'new', segment: 'smb', amount: 50_000 }),
  ]

  it('returns stage counts ignoring the stage filter itself', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const { counts } = await api.list({ filter: { stages: ['negotiation'] } })
    expect(counts.new_lead).toBe(1)
    expect(counts.negotiation).toBe(2)
    expect(counts.lost).toBe(1)
    expect(counts.contacted).toBe(0)
  })

  it('filters rows by stage/type/segment/search', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const { rows, total } = await api.list({ filter: { stages: ['negotiation'] } })
    expect(total).toBe(2)
    expect(rows.map((r) => r.id).sort()).toEqual(['d2', 'd3'])

    const bySearch = await api.list({ filter: { search: 'alp' } })
    expect(bySearch.rows.map((r) => r.id)).toEqual(['d1'])

    const bySegment = await api.list({ filter: { segment: 'enterprise' } })
    expect(bySegment.rows.map((r) => r.id)).toEqual(['d2'])
  })

  it('sorts by amount and respects direction', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const asc = await api.list({ sort: { by: 'amount', dir: 'asc' } })
    expect(asc.rows.map((r) => r.id)).toEqual(['d4', 'd1', 'd3', 'd2'])

    const desc = await api.list({ sort: { by: 'amount', dir: 'desc' } })
    expect(desc.rows.map((r) => r.id)).toEqual(['d2', 'd3', 'd1', 'd4'])
  })

  it('sorts by score (priority) descending by default', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const { rows } = await api.list({})
    // d2 is renewal+enterprise+max-amount -> highest score
    expect(rows[0].id).toBe('d2')
  })

  it('paginates with offset/limit', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const { rows, total } = await api.list({ sort: { by: 'amount', dir: 'asc' }, page: { offset: 1, limit: 2 } })
    expect(total).toBe(4)
    expect(rows.map((r) => r.id)).toEqual(['d1', 'd3'])
  })

  it('does not leak mutable references to internal deals', async () => {
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const { rows } = await api.list({ filter: { search: 'alp' } })
    rows[0].company = 'Mutated'
    const again = await api.list({ filter: { search: 'alp' } })
    expect(again.rows[0].company).toBe('Alpha')
  })
})

describe('fakeApi.getById', () => {
  it('returns the deal by id', async () => {
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1' })]), { now: () => NOW, delay: instantDelay })
    const deal = await api.getById('d1')
    expect(deal.id).toBe('d1')
  })

  it('throws DealNotFoundError for an unknown id', async () => {
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1' })]), { now: () => NOW, delay: instantDelay })
    await expect(api.getById('missing')).rejects.toBeInstanceOf(DealNotFoundError)
  })
})

describe('fakeApi.move', () => {
  it('commits the move and bumps version on success', async () => {
    const rng = scriptedRng([0.5, 0.99]) // latency roll, then shouldFail roll (0.99 >= FAILURE_RATE -> succeed)
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', stage: 'new_lead', version: 1 })]), {
      now: () => NOW,
      delay: instantDelay,
      rng,
    })
    const updated = await api.move('d1', 'contacted', 1)
    expect(updated.stage).toBe('contacted')
    expect(updated.version).toBe(2)

    const fetched = await api.getById('d1')
    expect(fetched.stage).toBe('contacted')
    expect(fetched.version).toBe(2)
  })

  it('rejects without mutating the deal on a chaos failure', async () => {
    const rng = scriptedRng([0.5, 0.01]) // shouldFail roll (0.01 < FAILURE_RATE -> fail)
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', stage: 'new_lead', version: 1 })]), {
      now: () => NOW,
      delay: instantDelay,
      rng,
    })
    await expect(api.move('d1', 'contacted', 1)).rejects.toBeInstanceOf(DealMoveRejectedError)

    const fetched = await api.getById('d1')
    expect(fetched.stage).toBe('new_lead')
    expect(fetched.version).toBe(1)
  })

  it('throws DealNotFoundError for an unknown id', async () => {
    const api = createFakeApi(seedOf([]), { now: () => NOW, delay: instantDelay, rng: scriptedRng([0.5, 0.99]) })
    await expect(api.move('missing', 'contacted', 1)).rejects.toBeInstanceOf(DealNotFoundError)
  })

  it('applies last-write-wins: the move still commits even with a stale version, and bumps version', async () => {
    const rng = scriptedRng([0.5, 0.99])
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', stage: 'new_lead', version: 5 })]), {
      now: () => NOW,
      delay: instantDelay,
      rng,
    })
    // client saw version 1 (stale) but server is at version 5
    const updated = await api.move('d1', 'contacted', 1)
    expect(updated.stage).toBe('contacted')
    expect(updated.version).toBe(6)
  })

  it('notes the overwrite in the emitted event when the client version was stale', async () => {
    const rng = scriptedRng([0.5, 0.99])
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', stage: 'new_lead', version: 5 })]), {
      now: () => NOW,
      delay: instantDelay,
      rng,
    })
    const events: string[] = []
    api.subscribe((e) => events.push(e.summary))
    await api.move('d1', 'contacted', 1)
    expect(events[0]).toContain('overwrote')
  })

  it('is deterministic: identical seeded rng sequences produce identical outcomes', async () => {
    const outcomesFor = async (seed: number) => {
      const rng = createRng(seed)
      const api = createFakeApi(
        seedOf([
          makeDeal({ id: 'd1' }),
          makeDeal({ id: 'd2' }),
          makeDeal({ id: 'd3' }),
          makeDeal({ id: 'd4' }),
          makeDeal({ id: 'd5' }),
        ]),
        { now: () => NOW, delay: instantDelay, rng },
      )
      const results: string[] = []
      for (const id of ['d1', 'd2', 'd3', 'd4', 'd5']) {
        try {
          await api.move(id, 'contacted', 1)
          results.push('ok')
        } catch {
          results.push('fail')
        }
      }
      return results
    }

    const first = await outcomesFor(123)
    const second = await outcomesFor(123)
    expect(first).toEqual(second)
  })
})

describe('fakeApi.bulkMove', () => {
  let originalChunkSize: number

  beforeEach(() => {
    originalChunkSize = CONFIG.BULK_CHUNK_SIZE
  })

  it('streams one chunk result per chunk and emits a single end-of-bulk summary event', async () => {
    CONFIG.BULK_CHUNK_SIZE = 2
    try {
      const deals = [
        makeDeal({ id: 'd1', ownerId: 'rep-1' }),
        makeDeal({ id: 'd2', ownerId: 'rep-1' }),
        makeDeal({ id: 'd3', ownerId: 'rep-1' }),
      ]
      const rng = scriptedRng([0.5, 0.99, 0.99, 0.5, 0.99, 0.5, 0.99]) // all succeed
      const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay, rng })

      const events: string[] = []
      api.subscribe((e) => events.push(e.summary))

      const chunks = []
      for await (const result of api.bulkMove((d) => d.ownerId === 'rep-1', 'lost')) {
        chunks.push(result)
      }

      expect(chunks).toHaveLength(2) // 3 deals, chunk size 2 -> chunks of [2, 1]
      expect(chunks[0].totalChunks).toBe(2)
      const allOk = chunks.flatMap((c) => c.okIds)
      expect(allOk.sort()).toEqual(['d1', 'd2', 'd3'])

      expect(events).toHaveLength(1)
      expect(events[0]).toContain('Moved 3')

      for (const id of ['d1', 'd2', 'd3']) {
        const deal = await api.getById(id)
        expect(deal.stage).toBe('lost')
      }
    } finally {
      CONFIG.BULK_CHUNK_SIZE = originalChunkSize
    }
  })

  it('collects per-chunk failures without applying them, and reports the failure count in the summary', async () => {
    const deals = [makeDeal({ id: 'd1' }), makeDeal({ id: 'd2' })]
    // latency roll, then shouldFail for d1 (fail), shouldFail for d2 (succeed)
    const rng = scriptedRng([0.5, 0.01, 0.99])
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay, rng })

    const events: string[] = []
    api.subscribe((e) => events.push(e.summary))

    const chunks = []
    for await (const result of api.bulkMove(() => true, 'lost')) chunks.push(result)

    expect(chunks).toHaveLength(1)
    expect(chunks[0].okIds).toEqual(['d2'])
    expect(chunks[0].failedIds).toEqual(['d1'])

    const failedDeal = await api.getById('d1')
    expect(failedDeal.stage).toBe('new_lead') // untouched

    expect(events[0]).toContain('Moved 1')
    expect(events[0]).toContain('1 failed')
  })

  it('only moves deals matching the predicate', async () => {
    const deals = [
      makeDeal({ id: 'd1', ownerId: 'rep-1' }),
      makeDeal({ id: 'd2', ownerId: 'rep-2' }),
    ]
    const rng = scriptedRng([0.5, 0.99])
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay, rng })

    for await (const _ of api.bulkMove((d) => d.ownerId === 'rep-1', 'lost')) {
      // drain
    }

    expect((await api.getById('d1')).stage).toBe('lost')
    expect((await api.getById('d2')).stage).toBe('new_lead')
  })
})

describe('fakeApi teammate primitives (no latency/failure — simulating an already-committed server change)', () => {
  it('sampleDeals returns live deals without mutating anything', () => {
    const deals = [makeDeal({ id: 'd1' }), makeDeal({ id: 'd2' }), makeDeal({ id: 'd3' })]
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const sample = api.sampleDeals(2, createRng(1))
    expect(sample).toHaveLength(2)
    for (const deal of sample) expect(deals.map((d) => d.id)).toContain(deal.id)
  })

  it('sampleDeals returns at most the number of deals that exist', () => {
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1' })]), { now: () => NOW, delay: instantDelay })
    expect(api.sampleDeals(5, createRng(1))).toHaveLength(1)
  })

  it('teammateUpdate commits a stage change instantly and emits an "updated" event', async () => {
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', stage: 'new_lead', version: 1 })]), {
      now: () => NOW,
      delay: instantDelay,
    })
    const events: string[] = []
    api.subscribe((e) => events.push(e.summary))

    const updated = api.teammateUpdate('d1', { stage: 'negotiation' }, 'rep-2')

    expect(updated?.stage).toBe('negotiation')
    expect(updated?.version).toBe(2)
    expect((await api.getById('d1')).stage).toBe('negotiation')
    expect(events).toHaveLength(1)
    expect(events[0]).toContain('negotiation')
  })

  it('teammateUpdate commits an amount change and emits an event', async () => {
    const api = createFakeApi(seedOf([makeDeal({ id: 'd1', amount: 100_000 })]), {
      now: () => NOW,
      delay: instantDelay,
    })
    const updated = api.teammateUpdate('d1', { amount: 250_000 }, 'rep-2')
    expect(updated?.amount).toBe(250_000)
    expect((await api.getById('d1')).amount).toBe(250_000)
  })

  it('teammateUpdate is a no-op for an unknown id', () => {
    const api = createFakeApi(seedOf([]), { now: () => NOW, delay: instantDelay })
    expect(api.teammateUpdate('missing', { stage: 'lost' }, 'rep-2')).toBeUndefined()
  })

  it('teammateBulkMove commits every targeted deal and emits a single grouped event', async () => {
    const deals = [makeDeal({ id: 'd1' }), makeDeal({ id: 'd2' }), makeDeal({ id: 'd3' })]
    const api = createFakeApi(seedOf(deals), { now: () => NOW, delay: instantDelay })
    const events: string[] = []
    api.subscribe((e) => events.push(e.summary))

    api.teammateBulkMove(['d1', 'd2', 'd3'], 'lost', 'rep-2')

    for (const id of ['d1', 'd2', 'd3']) {
      expect((await api.getById(id)).stage).toBe('lost')
    }
    expect(events).toHaveLength(1)
    expect(events[0]).toContain('Moved 3')
  })
})
