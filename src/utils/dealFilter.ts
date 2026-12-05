import type { Deal, DealType, Segment, Stage } from './types'

export interface DealFilter {
  ownerId?: string
  stages?: Stage[] // matches ANY of these; empty/undefined = all stages
  type?: DealType
  segment?: Segment
  search?: string
}

// Shared by the fake API's query engine and the store's "select all matching
// this filter" predicate, so both layers agree on what a deal "matches".
export function matchesFilter(deal: Deal, filter: DealFilter): boolean {
  if (filter.ownerId && deal.ownerId !== filter.ownerId) return false
  if (filter.stages && filter.stages.length > 0 && !filter.stages.includes(deal.stage)) return false
  if (filter.type && deal.type !== filter.type) return false
  if (filter.segment && deal.segment !== filter.segment) return false
  if (filter.search && !deal.company.toLowerCase().includes(filter.search.toLowerCase())) return false
  return true
}
