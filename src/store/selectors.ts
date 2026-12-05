import type { DealFilter } from '../utils/dealFilter'
import type { StoreState } from './index'

// Combines identitySlice (scope/currentUserId) + uiSlice (filters) into the
// DealFilter shape the fake API and selection predicates both understand.
// Shared by dealsSlice.loadDeals and selectionSlice.selectAllInFilter so they
// never drift apart on what "matches the current filter" means.
export function selectCurrentFilter(state: StoreState): DealFilter {
  return {
    ownerId: state.scope === 'mine' ? state.currentUserId : undefined,
    stages: state.stageFilter.length > 0 ? state.stageFilter : undefined,
    type: state.typeFilter ?? undefined,
    segment: state.segmentFilter ?? undefined,
    search: state.search || undefined,
  }
}
