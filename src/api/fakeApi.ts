import { matchesFilter, type DealFilter } from '../utils/dealFilter'
import { score } from '../utils/priority'
import { STAGE_ORDER, stageIndex } from '../utils/stages'
import type { Deal, Stage } from '../utils/types'
import { CONFIG } from './chaosConfig'
import { DealEventEmitter, type DealEvent, type Unsubscribe } from './events'
import { chance, createRng, randInt, type Rng } from './rng'
import type { SeedResult } from './seed'

export type ListFilter = DealFilter

export interface ListSort {
  by: 'score' | 'amount' | 'lastActivityAt' | 'company' | 'licenses'
  dir: 'asc' | 'desc'
}

export interface ListPage {
  offset: number
  limit: number
}

export interface ListParams {
  filter?: ListFilter
  sort?: ListSort
  page?: ListPage
}

export interface ListResult {
  rows: Deal[]
  total: number
  counts: Record<Stage, number>
  // Aggregates over every deal matching the current filters (not just the
  // loaded page), so the footer's totals stay honest at any scroll position.
  totalAmount: number
  totalLicenses: number
}

export interface ChunkResult {
  chunkIndex: number
  totalChunks: number
  okIds: string[]
  failedIds: string[]
}

export class DealNotFoundError extends Error {
  constructor(public readonly dealId: string) {
    super(`Deal not found: ${dealId}`)
  }
}

export class DealMoveRejectedError extends Error {
  constructor(
    public readonly dealId: string,
    public readonly toStage: Stage,
  ) {
    super(`Move rejected for deal ${dealId} -> ${toStage}`)
  }
}

export interface FakeApiDeps {
  rng?: Rng
  now?: () => number
  delay?: (ms: number) => Promise<void>
}

const DEFAULT_SORT: ListSort = { by: 'score', dir: 'desc' }
const DEFAULT_PAGE: ListPage = { offset: 0, limit: 50 }

function realDelay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function emptyStageCounts(): Record<Stage, number> {
  const counts = {} as Record<Stage, number>
  for (const stage of STAGE_ORDER) counts[stage] = 0
  return counts
}

function matchesFilterExceptStage(deal: Deal, filter: ListFilter): boolean {
  return matchesFilter(deal, { ...filter, stages: undefined })
}

// Precompute the sort key once per deal (instead of recomputing per comparison
// inside the sort callback) — keeps sorting 50k rows by score/date fast.
function sortDeals(deals: Deal[], sort: ListSort, now: number): Deal[] {
  const sign = sort.dir === 'asc' ? 1 : -1

  if (sort.by === 'score') {
    const keyed = deals.map((deal) => ({ deal, score: score(deal, now) }))
    keyed.sort((a, b) => {
      if (a.score !== b.score) return sign * (a.score - b.score)
      // Later stage wins the tie regardless of sort direction (SPEC §5).
      return stageIndex(b.deal.stage) - stageIndex(a.deal.stage)
    })
    return keyed.map((k) => k.deal)
  }

  if (sort.by === 'amount') {
    return [...deals].sort((a, b) => sign * (a.amount - b.amount))
  }

  if (sort.by === 'licenses') {
    return [...deals].sort((a, b) => sign * (a.licenses - b.licenses))
  }

  if (sort.by === 'company') {
    return [...deals].sort((a, b) => sign * a.company.localeCompare(b.company))
  }

  const keyed = deals.map((deal) => ({ deal, ts: new Date(deal.lastActivityAt).getTime() }))
  keyed.sort((a, b) => sign * (a.ts - b.ts))
  return keyed.map((k) => k.deal)
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size))
  return chunks
}

export function createFakeApi(seedResult: SeedResult, deps: FakeApiDeps = {}) {
  const rng = deps.rng ?? createRng(Date.now())
  const now = deps.now ?? Date.now
  const delay = deps.delay ?? realDelay
  const dealsById = new Map(seedResult.deals.map((deal) => [deal.id, deal]))
  const events = new DealEventEmitter()

  function latencyMs(): number {
    const [min, max] = CONFIG.LATENCY_MS
    return randInt(rng, min, max)
  }

  function shouldFail(): boolean {
    return chance(rng, CONFIG.FAILURE_RATE)
  }

  function applyMove(deal: Deal, toStage: Stage): Deal {
    const nowIso = new Date(now()).toISOString()
    return { ...deal, stage: toStage, version: deal.version + 1, updatedAt: nowIso, lastActivityAt: nowIso }
  }

  // Applies a change and bumps bookkeeping fields, without touching latency/
  // failure — those model *this client's* network, not a teammate's already-
  // committed server-side change.
  function commitTeammateChange(dealId: string, patch: Partial<Pick<Deal, 'stage' | 'amount'>>): Deal | undefined {
    const deal = dealsById.get(dealId)
    if (!deal) return undefined
    const nowIso = new Date(now()).toISOString()
    const updated: Deal = { ...deal, ...patch, version: deal.version + 1, updatedAt: nowIso, lastActivityAt: nowIso }
    dealsById.set(dealId, updated)
    return updated
  }

  async function list(params: ListParams = {}): Promise<ListResult> {
    const filter = params.filter ?? {}
    const sort = params.sort ?? DEFAULT_SORT
    const page = params.page ?? DEFAULT_PAGE

    const baseFiltered = [...dealsById.values()].filter((deal) => matchesFilterExceptStage(deal, filter))
    const counts = emptyStageCounts()
    for (const deal of baseFiltered) counts[deal.stage] += 1

    const filtered =
      filter.stages && filter.stages.length > 0
        ? baseFiltered.filter((deal) => filter.stages!.includes(deal.stage))
        : baseFiltered
    const sorted = sortDeals(filtered, sort, now())
    const rows = sorted.slice(page.offset, page.offset + page.limit).map((deal) => ({ ...deal }))

    let totalAmount = 0
    let totalLicenses = 0
    for (const deal of filtered) {
      totalAmount += deal.amount
      totalLicenses += deal.licenses
    }

    return { rows, total: sorted.length, counts, totalAmount, totalLicenses }
  }

  async function getById(id: string): Promise<Deal> {
    const deal = dealsById.get(id)
    if (!deal) throw new DealNotFoundError(id)
    return { ...deal }
  }

  async function move(id: string, toStage: Stage, version: number, actorId = 'me'): Promise<Deal> {
    await delay(latencyMs())

    const deal = dealsById.get(id)
    if (!deal) throw new DealNotFoundError(id)
    if (shouldFail()) throw new DealMoveRejectedError(id, toStage)

    const overwritten = deal.version !== version
    const updated = applyMove(deal, toStage)
    dealsById.set(id, updated)

    events.emit({
      kind: 'updated',
      actorId,
      dealIds: [id],
      company: deal.company,
      toStage,
      summary: overwritten
        ? `${deal.company} moved to ${toStage} (overwrote a newer change)`
        : `${deal.company} moved to ${toStage}`,
      at: new Date(now()).toISOString(),
    })

    return { ...updated }
  }

  async function* bulkMove(
    predicate: (deal: Deal) => boolean,
    toStage: Stage,
    actorId = 'me',
  ): AsyncGenerator<ChunkResult, void, void> {
    const matching = [...dealsById.values()].filter(predicate)
    const chunks = chunk(matching, CONFIG.BULK_CHUNK_SIZE)
    let totalOk = 0
    let totalFailed = 0

    for (let i = 0; i < chunks.length; i++) {
      await delay(latencyMs())

      const okIds: string[] = []
      const failedIds: string[] = []
      for (const deal of chunks[i]) {
        if (shouldFail()) {
          failedIds.push(deal.id)
        } else {
          dealsById.set(deal.id, applyMove(deal, toStage))
          okIds.push(deal.id)
        }
      }

      totalOk += okIds.length
      totalFailed += failedIds.length
      yield { chunkIndex: i + 1, totalChunks: chunks.length, okIds, failedIds }
    }

    events.emit({
      kind: 'bulk',
      actorId,
      dealIds: matching.map((deal) => deal.id),
      toStage,
      summary:
        totalFailed > 0
          ? `Moved ${totalOk} -> ${toStage} (${totalFailed} failed)`
          : `Moved ${totalOk} -> ${toStage}`,
      at: new Date(now()).toISOString(),
    })
  }

  function subscribe(cb: (event: DealEvent) => void): Unsubscribe {
    return events.subscribe(cb)
  }

  // Returns up to `count` random, distinct live deals — lets the teammate
  // simulator pick targets (and see their current stage/amount) without a
  // dedicated query API. Partial Fisher-Yates: O(count), not O(all deals).
  function sampleDeals(count: number, sampleRng: Rng): Deal[] {
    const all = [...dealsById.values()]
    const limit = Math.min(count, all.length)
    for (let i = 0; i < limit; i++) {
      const j = i + Math.floor(sampleRng() * (all.length - i))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    return all.slice(0, limit)
  }

  // A teammate's stage/amount change, as if it already succeeded server-side.
  function teammateUpdate(dealId: string, patch: Partial<Pick<Deal, 'stage' | 'amount'>>, actorId: string): Deal | undefined {
    const updated = commitTeammateChange(dealId, patch)
    if (!updated) return undefined

    events.emit({
      kind: 'updated',
      actorId,
      dealIds: [dealId],
      company: updated.company,
      toStage: patch.stage,
      fieldChanged: patch.stage ? undefined : patch.amount !== undefined ? 'Deal value' : undefined,
      summary: patch.stage ? `${updated.company} moved to ${patch.stage}` : `${updated.company} updated`,
      at: updated.updatedAt,
    })
    return updated
  }

  // A teammate's bulk move — same idea as bulkMove, but instant and always ok
  // (it's simulating a change the server already has, not a write in flight).
  function teammateBulkMove(dealIds: string[], toStage: Stage, actorId: string): void {
    const touched: string[] = []
    for (const id of dealIds) {
      if (commitTeammateChange(id, { stage: toStage })) touched.push(id)
    }
    if (touched.length === 0) return

    events.emit({
      kind: 'bulk',
      actorId,
      dealIds: touched,
      toStage,
      summary: `Moved ${touched.length} -> ${toStage}`,
      at: new Date(now()).toISOString(),
    })
  }

  return { list, getById, move, bulkMove, subscribe, sampleDeals, teammateUpdate, teammateBulkMove }
}

export type FakeApi = ReturnType<typeof createFakeApi>
