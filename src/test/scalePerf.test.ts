import { afterEach, describe, expect, it } from 'vitest'
import { CONFIG } from '../api/chaosConfig'
import { createFakeApi } from '../api/fakeApi'
import { seedDatabase } from '../api/seed'

// Phase 7 exit criteria: stays smooth at 50k deals even under worst-case
// chaos (1.5s latency, high failure). Latency is driven through an injected
// instant `delay` so the test stays fast — what's under test is that the
// computed latency/failure/chunking logic is correct at scale, not that we
// can tolerate literally waiting 1.5s per chunk in a test run.

describe('Phase 7 exit: smooth at 50k under worst-case chaos', () => {
  const originalLatency = CONFIG.LATENCY_MS
  const originalFailureRate = CONFIG.FAILURE_RATE
  const originalChunkSize = CONFIG.BULK_CHUNK_SIZE

  afterEach(() => {
    CONFIG.LATENCY_MS = originalLatency
    CONFIG.FAILURE_RATE = originalFailureRate
    CONFIG.BULK_CHUNK_SIZE = originalChunkSize
  })

  it('list() stays fast at 50k deals sorted by score', async () => {
    const seedResult = seedDatabase(1, 50_000, Date.now())
    const api = createFakeApi(seedResult, { delay: () => Promise.resolve() })

    const start = performance.now()
    const result = await api.list({ sort: { by: 'score', dir: 'desc' }, page: { offset: 0, limit: 50_000 } })
    const elapsed = performance.now() - start

    expect(result.rows).toHaveLength(50_000)
    expect(elapsed).toBeLessThan(500) // generous budget; typically well under 100ms
  })

  it('a single move respects worst-case latency (1.5s) without the test actually waiting', async () => {
    CONFIG.LATENCY_MS = [1500, 1500]
    const seedResult = seedDatabase(2, 100, Date.now())
    const observedDelaysMs: number[] = []
    const api = createFakeApi(seedResult, {
      delay: (ms) => {
        observedDelaysMs.push(ms)
        return Promise.resolve()
      },
    })

    const deal = seedResult.deals[0]
    await api.move(deal.id, 'lost', deal.version).catch(() => {}) // may also fail under chaos; latency is what's under test
    expect(observedDelaysMs).toEqual([1500])
  })

  it('bulk-moves 50k deals under a high failure rate, completing quickly with a correct ok/failed split', async () => {
    CONFIG.LATENCY_MS = [1500, 1500] // worst case — instant `delay` below keeps the test fast
    CONFIG.FAILURE_RATE = 0.9 // high failure
    CONFIG.BULK_CHUNK_SIZE = 2_000
    const seedResult = seedDatabase(3, 50_000, Date.now())
    const api = createFakeApi(seedResult, { delay: () => Promise.resolve() })

    const start = performance.now()
    let okCount = 0
    let failedCount = 0
    let chunkCount = 0
    for await (const chunk of api.bulkMove(() => true, 'lost')) {
      chunkCount++
      okCount += chunk.okIds.length
      failedCount += chunk.failedIds.length
    }
    const elapsed = performance.now() - start

    expect(chunkCount).toBe(Math.ceil(50_000 / CONFIG.BULK_CHUNK_SIZE))
    expect(okCount + failedCount).toBe(50_000)
    // ~90% should fail; a loose bound avoids flakiness while still proving
    // the high failure rate was actually honored, not silently dropped.
    expect(failedCount).toBeGreaterThan(okCount)
    expect(elapsed).toBeLessThan(1000)
  })
})
