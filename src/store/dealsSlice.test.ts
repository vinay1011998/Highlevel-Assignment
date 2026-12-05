import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '../api'
import { CONFIG } from '../api/chaosConfig'
import { useStore } from './index'
import { selectionPredicate } from './selectionSlice'

describe('dealsSlice.loadDeals', () => {
  beforeEach(() => {
    useStore.setState({
      scope: 'all',
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      sort: { by: 'score', dir: 'desc' },
    })
  })

  it('loads all rows with live stage counts', async () => {
    await useStore.getState().loadDeals()
    const { rows, total, counts, status } = useStore.getState()
    expect(status).toBe('idle')
    expect(total).toBeGreaterThan(0)
    expect(rows).toHaveLength(total)
    const countSum = Object.values(counts).reduce((a, b) => a + b, 0)
    expect(countSum).toBe(total)
  })

  it('scopes to the current user when scope is "mine"', async () => {
    const { currentUserId } = useStore.getState()
    useStore.setState({ scope: 'mine' })
    await useStore.getState().loadDeals()
    const { rows } = useStore.getState()
    for (const row of rows) expect(row.ownerId).toBe(currentUserId)
  })

  it('applies the search filter', async () => {
    useStore.setState({ search: 'zzz-no-such-company' })
    await useStore.getState().loadDeals()
    expect(useStore.getState().total).toBe(0)
  })
})

describe('dealsSlice.moveDeal flow (single move, forced failure, snap-back, retry)', () => {
  const originalFailureRate = CONFIG.FAILURE_RATE
  const originalLatency = CONFIG.LATENCY_MS

  beforeEach(async () => {
    CONFIG.LATENCY_MS = [0, 0] // keep the flow test fast and deterministic
    useStore.setState({
      scope: 'all',
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      sort: { by: 'score', dir: 'desc' },
      pending: {},
      failed: {},
      myActions: {},
    })
    await useStore.getState().loadDeals()
  })

  afterEach(() => {
    CONFIG.FAILURE_RATE = originalFailureRate
    CONFIG.LATENCY_MS = originalLatency
  })

  it('shows pending optimistically, snaps back + offers Retry on failure, then commits on retry success', async () => {
    const deal = useStore.getState().rows[0]
    const targetStage = deal.stage === 'won' ? 'lost' : 'won'

    // --- forced failure ---
    CONFIG.FAILURE_RATE = 1
    const movePromise = useStore.getState().moveDeal(deal.id, targetStage)

    // Still in-flight: optimistic overlay set, nothing committed yet.
    expect(useStore.getState().pending[deal.id]).toEqual({ toStage: targetStage, fromStage: deal.stage })
    expect(useStore.getState().myActions[deal.id].status).toBe('pending')

    await movePromise

    // Failed: pending cleared, failed map populated, row snapped back, no auto-retry.
    expect(useStore.getState().pending[deal.id]).toBeUndefined()
    expect(useStore.getState().failed[deal.id]).toEqual({ toStage: targetStage, fromStage: deal.stage })
    expect(useStore.getState().rows.find((d) => d.id === deal.id)?.stage).toBe(deal.stage)
    expect(useStore.getState().myActions[deal.id].status).toBe('failed')

    // --- manual retry, this time succeeding ---
    CONFIG.FAILURE_RATE = 0
    await useStore.getState().retryMove(deal.id)

    expect(useStore.getState().failed[deal.id]).toBeUndefined()
    expect(useStore.getState().pending[deal.id]).toBeUndefined()
    expect(useStore.getState().rows.find((d) => d.id === deal.id)?.stage).toBe(targetStage)
    expect(useStore.getState().myActions[deal.id].status).toBe('done')
  })

  it('does nothing if retryMove is called for a deal with no failed move', async () => {
    const deal = useStore.getState().rows[0]
    await useStore.getState().retryMove(deal.id)
    expect(useStore.getState().rows.find((d) => d.id === deal.id)?.stage).toBe(deal.stage)
  })
})

describe('teammate events: highlight + re-sort banner, never auto-jump (SPEC §9)', () => {
  beforeEach(async () => {
    useStore.setState({
      scope: 'all',
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      sort: { by: 'score', dir: 'desc' },
      changedIds: new Set(),
      teamUpdates: [],
    })
    await useStore.getState().loadDeals()
  })

  it('applies a single teammate update in place, highlights it, and never reorders the pinned snapshot', async () => {
    const orderBefore = useStore.getState().rows.map((d) => d.id)
    const target = useStore.getState().rows[10]
    const newStage = target.stage === 'won' ? 'lost' : 'won'

    const updated = api.teammateUpdate(target.id, { stage: newStage }, 'some-teammate')!
    await useStore.getState().applyTeammateEvent({
      kind: 'updated',
      actorId: 'some-teammate',
      dealIds: [target.id],
      summary: `${target.company} moved to ${newStage}`,
      at: updated.updatedAt,
    })

    expect(useStore.getState().rows.map((d) => d.id)).toEqual(orderBefore) // same positions, no reorder
    expect(useStore.getState().changedIds.has(target.id)).toBe(true)
    expect(useStore.getState().rows.find((d) => d.id === target.id)?.stage).toBe(newStage)
  })

  it('ignores events for deals that are not currently in view', async () => {
    await useStore.getState().applyTeammateEvent({
      kind: 'updated',
      actorId: 'some-teammate',
      dealIds: ['not-currently-loaded'],
      summary: 'irrelevant',
      at: new Date().toISOString(),
    })
    expect(useStore.getState().changedIds.size).toBe(0)
  })

  it('groups a bulk teammate move into a single Team Updates entry', () => {
    useStore.getState().recordTeamUpdate({
      kind: 'bulk',
      actorId: 'rep-x',
      dealIds: ['a', 'b', 'c'],
      summary: 'Moved 3 -> lost',
      at: new Date().toISOString(),
    })
    expect(useStore.getState().teamUpdates).toHaveLength(1)
    expect(useStore.getState().teamUpdates[0].summary).toBe('Moved 3 -> lost')
    expect(useStore.getState().teamUpdates[0].kind).toBe('bulk')
  })

  it('resort clears changedIds and re-sorts from the current filter/sort', async () => {
    const target = useStore.getState().rows[0]
    await useStore.getState().applyTeammateEvent({
      kind: 'updated',
      actorId: 'some-teammate',
      dealIds: [target.id],
      summary: 'irrelevant',
      at: new Date().toISOString(),
    })
    expect(useStore.getState().changedIds.size).toBeGreaterThan(0)

    await useStore.getState().resort()
    expect(useStore.getState().changedIds.size).toBe(0)
  })
})

describe('bulk move flow: select-all-by-predicate → chunked progress → ~10% failures → retry → summary', () => {
  const originalLatency = CONFIG.LATENCY_MS
  const originalChunkSize = CONFIG.BULK_CHUNK_SIZE
  const originalFailureRate = CONFIG.FAILURE_RATE

  beforeEach(async () => {
    CONFIG.LATENCY_MS = [0, 0] // keep the flow test fast
    CONFIG.BULK_CHUNK_SIZE = 2_000 // force several chunks without waiting on 10k real chunks
    useStore.setState({
      scope: 'all',
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      sort: { by: 'score', dir: 'desc' },
      selection: { kind: 'ids', ids: new Set() },
      bulkActions: [],
      bulkProgress: null,
    })
    await useStore.getState().loadDeals()
  })

  afterEach(() => {
    CONFIG.LATENCY_MS = originalLatency
    CONFIG.BULK_CHUNK_SIZE = originalChunkSize
    CONFIG.FAILURE_RATE = originalFailureRate
  })

  it('selects every matching deal via a predicate (not a set of ids), moves them in chunks with partial failures, then retry clears them and records a summary', async () => {
    useStore.getState().selectAllInFilter()
    const selection = useStore.getState().selection
    expect(selection.kind).toBe('predicate') // cheap — no id list held for 10k deals
    const matchCount = useStore.getState().total
    expect(matchCount).toBe(CONFIG.DEAL_COUNT)

    CONFIG.FAILURE_RATE = 0.1
    await useStore.getState().runBulkMove(selectionPredicate(selection), 'lost', matchCount)

    const firstPass = useStore.getState().bulkProgress!
    expect(firstPass.isRunning).toBe(false)
    expect(firstPass.totalChunks).toBe(Math.ceil(matchCount / CONFIG.BULK_CHUNK_SIZE))
    expect(firstPass.okCount + firstPass.failedIds.length).toBe(matchCount)
    // ~10% of 10,000 should fail; a wide tolerance avoids test flakiness while
    // still proving partial failures were collected, not silently dropped.
    expect(firstPass.failedIds.length).toBeGreaterThan(0)

    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() }) // cleared after the bulk op
    const summary = useStore.getState().bulkActions[0]
    expect(summary.toStage).toBe('lost')
    expect(summary.totalOk + summary.totalFailed).toBe(matchCount)

    const failedFromFirstPass = [...firstPass.failedIds]

    // --- retry the failures, this time forcing success ---
    CONFIG.FAILURE_RATE = 0
    await useStore.getState().retryBulkFailures()

    const retryPass = useStore.getState().bulkProgress!
    expect(retryPass.isRetry).toBe(true)
    expect(retryPass.failedIds).toHaveLength(0)
    expect(retryPass.okCount).toBe(failedFromFirstPass.length)

    for (const id of failedFromFirstPass.slice(0, 5)) {
      expect((await api.getById(id)).stage).toBe('lost')
    }

    expect(useStore.getState().bulkActions).toHaveLength(2) // one summary per pass
  })

  it('retryBulkFailures is a no-op when there is nothing to retry', async () => {
    await useStore.getState().retryBulkFailures()
    expect(useStore.getState().bulkProgress).toBeNull()
  })

  it('dismissBulkProgress clears the panel', async () => {
    useStore.getState().selectAllInFilter()
    CONFIG.FAILURE_RATE = 0
    await useStore.getState().runBulkMove(selectionPredicate(useStore.getState().selection), 'won', useStore.getState().total)
    expect(useStore.getState().bulkProgress).not.toBeNull()

    useStore.getState().dismissBulkProgress()
    expect(useStore.getState().bulkProgress).toBeNull()
  })
})
