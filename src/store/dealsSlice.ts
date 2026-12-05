import type { StateCreator } from 'zustand'
import { api, DealMoveRejectedError } from '../api'
import { CONFIG } from '../api/chaosConfig'
import type { DealEvent } from '../api/events'
import { STAGE_ORDER } from '../utils/stages'
import type { Deal, Stage } from '../utils/types'
import type { StoreState } from './index'
import { selectCurrentFilter } from './selectors'

function emptyStageCounts(): Record<Stage, number> {
  const counts = {} as Record<Stage, number>
  for (const stage of STAGE_ORDER) counts[stage] = 0
  return counts
}

function omit<T extends Record<string, unknown>>(record: T, key: string): T {
  const copy = { ...record }
  delete copy[key]
  return copy
}

export interface PendingMove {
  toStage: Stage
  fromStage: Stage
}

export interface FailedMove {
  toStage: Stage
  fromStage: Stage
}

export interface BulkProgress {
  toStage: Stage
  totalChunks: number
  completedChunks: number
  totalMatched: number
  okCount: number
  failedIds: string[]
  isRunning: boolean
  isRetry: boolean
}

export interface DealsSlice {
  rows: Deal[]
  total: number
  counts: Record<Stage, number>
  // Sums over every deal matching the current filters (footer totals) — not
  // just the loaded rows.
  totalAmount: number
  totalLicenses: number
  status: 'idle' | 'loading' | 'error'
  // deal.stage in `rows` is always the last server-confirmed value. In-flight
  // and failed moves live in these overlays instead of mutating it in place.
  pending: Record<string, PendingMove>
  failed: Record<string, FailedMove>
  // Rows touched by a teammate event since the last explicit sort — drives the
  // highlight + "N changed — re-sort" banner. `rows` keeps its pinned order;
  // only the matching row's data is refreshed (SPEC §9: never auto-reorder).
  changedIds: Set<string>
  // Live progress for an in-flight (or just-finished) bulk move. null when idle.
  bulkProgress: BulkProgress | null
  loadDeals: () => Promise<void>
  moveDeal: (dealId: string, toStage: Stage) => Promise<void>
  retryMove: (dealId: string) => Promise<void>
  applyTeammateEvent: (event: DealEvent) => Promise<void>
  resort: () => Promise<void>
  runBulkMove: (predicate: (deal: Deal) => boolean, toStage: Stage, matchCount: number) => Promise<void>
  retryBulkFailures: () => Promise<void>
  dismissBulkProgress: () => void
}

export const createDealsSlice: StateCreator<StoreState, [], [], DealsSlice> = (set, get) => {
  async function performMove(dealId: string, toStage: Stage): Promise<void> {
    const deal = get().rows.find((d) => d.id === dealId)
    if (!deal) return
    const fromStage = deal.stage

    set((state) => ({
      pending: { ...state.pending, [dealId]: { toStage, fromStage } },
      failed: omit(state.failed, dealId),
    }))
    get().recordActionPending(dealId, deal.company, toStage)

    try {
      const updated = await api.move(dealId, toStage, deal.version, get().currentUserId)
      set((state) => ({
        rows: state.rows.map((row) => (row.id === dealId ? updated : row)),
        pending: omit(state.pending, dealId),
      }))
      get().recordActionDone(dealId)
    } catch (error) {
      if (!(error instanceof DealMoveRejectedError)) throw error
      // Snap back: `rows` was never mutated, so the confirmed stage already
      // reflects `fromStage`. No auto-retry — the user decides from here.
      set((state) => ({
        pending: omit(state.pending, dealId),
        failed: { ...state.failed, [dealId]: { toStage, fromStage } },
      }))
      get().recordActionFailed(dealId)
    }
  }

  // Drives one bulk move (or a retry-of-failures pass): streams chunk results
  // into bulkProgress, then refreshes rows + records one summary at the end.
  async function runBulk(predicate: (deal: Deal) => boolean, toStage: Stage, matchCount: number, isRetry: boolean): Promise<void> {
    set({
      bulkProgress: { toStage, totalChunks: 0, completedChunks: 0, totalMatched: matchCount, okCount: 0, failedIds: [], isRunning: true, isRetry },
    })

    let okCount = 0
    const failedIds: string[] = []
    for await (const chunk of api.bulkMove(predicate, toStage, get().currentUserId)) {
      okCount += chunk.okIds.length
      failedIds.push(...chunk.failedIds)
      set((state) => ({
        bulkProgress: state.bulkProgress && {
          ...state.bulkProgress,
          totalChunks: chunk.totalChunks,
          completedChunks: chunk.chunkIndex,
          okCount,
          failedIds: [...failedIds],
        },
      }))
    }

    set((state) => ({ bulkProgress: state.bulkProgress && { ...state.bulkProgress, isRunning: false } }))
    get().recordBulkAction(toStage, okCount, failedIds.length)
    get().clearSelection()
    await get().loadDeals()
  }

  return {
    rows: [],
    total: 0,
    counts: emptyStageCounts(),
    totalAmount: 0,
    totalLicenses: 0,
    status: 'idle',
    pending: {},
    failed: {},
    changedIds: new Set(),
    bulkProgress: null,

    loadDeals: async () => {
      set({ status: 'loading' })

      try {
        const result = await api.list({
          filter: selectCurrentFilter(get()),
          sort: get().sort,
          // The fake API owns all deals; the client takes the full filtered+sorted
          // set and lets the virtualizer window over it (see hooks/useVirtualRows).
          page: { offset: 0, limit: CONFIG.DEAL_COUNT },
        })
        // A fresh sorted snapshot — any prior "changed since last sort" rows are moot.
        set({
          rows: result.rows,
          total: result.total,
          counts: result.counts,
          totalAmount: result.totalAmount,
          totalLicenses: result.totalLicenses,
          status: 'idle',
          changedIds: new Set(),
        })
      } catch {
        set({ status: 'error' })
      }
    },

    moveDeal: (dealId, toStage) => performMove(dealId, toStage),

    retryMove: (dealId) => {
      const failedMove = get().failed[dealId]
      if (!failedMove) return Promise.resolve()
      return performMove(dealId, failedMove.toStage)
    },

    applyTeammateEvent: async (event) => {
      const currentRows = get().rows
      const affectedIds = event.dealIds.filter((id) => currentRows.some((row) => row.id === id))
      if (affectedIds.length === 0) return

      const updatedDeals = await Promise.all(affectedIds.map((id) => api.getById(id)))
      const updatedById = new Map(updatedDeals.map((deal) => [deal.id, deal]))

      set((state) => ({
        // Same array positions — only the matching rows' data changes.
        rows: state.rows.map((row) => updatedById.get(row.id) ?? row),
        changedIds: new Set([...state.changedIds, ...affectedIds]),
      }))
    },

    // The banner's "re-sort" action: refetches with the current filter/sort,
    // which also clears changedIds (see loadDeals above).
    resort: () => get().loadDeals(),

    runBulkMove: (predicate, toStage, matchCount) => runBulk(predicate, toStage, matchCount, false),

    retryBulkFailures: () => {
      const progress = get().bulkProgress
      if (!progress || progress.failedIds.length === 0) return Promise.resolve()
      const idsToRetry = new Set(progress.failedIds)
      return runBulk((deal) => idsToRetry.has(deal.id), progress.toStage, idsToRetry.size, true)
    },

    dismissBulkProgress: () => set({ bulkProgress: null }),
  }
}
