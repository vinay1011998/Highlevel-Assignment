import type { StateCreator } from 'zustand'
import { matchesFilter, type DealFilter } from '../utils/dealFilter'
import type { Deal } from '../utils/types'
import type { StoreState } from './index'
import { selectCurrentFilter } from './selectors'

// "ids" for a handful of manually-checked rows; "predicate" for select-all —
// cheap no matter how many deals match (never holds thousands of ids).
export type Selection = { kind: 'ids'; ids: Set<string> } | { kind: 'predicate'; filter: DealFilter; matchCount: number }

export interface SelectionSlice {
  selection: Selection
  toggleSelected: (dealId: string) => void
  selectAllInFilter: () => void
  clearSelection: () => void
  setSelectionIds: (ids: Set<string>) => void
}

const EMPTY_SELECTION: Selection = { kind: 'ids', ids: new Set() }

export const createSelectionSlice: StateCreator<StoreState, [], [], SelectionSlice> = (set, get) => ({
  selection: EMPTY_SELECTION,

  toggleSelected: (dealId) =>
    set((state) => {
      // Any manual checkbox click drops out of "select all in filter" and
      // starts a precise ids-based selection instead.
      const ids = state.selection.kind === 'ids' ? new Set(state.selection.ids) : new Set<string>()
      if (ids.has(dealId)) ids.delete(dealId)
      else ids.add(dealId)
      return { selection: { kind: 'ids', ids } }
    }),

  selectAllInFilter: () => {
    const filter = selectCurrentFilter(get())
    set({ selection: { kind: 'predicate', filter, matchCount: get().total } })
  },

  clearSelection: () => set({ selection: EMPTY_SELECTION }),

  // Used by Shift+↑/↓ range-select (SPEC §12) to set an explicit contiguous
  // range of ids in one go, rather than toggling one at a time.
  setSelectionIds: (ids) => set({ selection: { kind: 'ids', ids } }),
})

export function selectionPredicate(selection: Selection): (deal: Deal) => boolean {
  if (selection.kind === 'predicate') {
    const filter = selection.filter
    return (deal) => matchesFilter(deal, filter)
  }
  const ids = selection.ids
  return (deal) => ids.has(deal.id)
}

export function selectionCount(selection: Selection): number {
  return selection.kind === 'predicate' ? selection.matchCount : selection.ids.size
}

export function isSelected(selection: Selection, deal: Deal): boolean {
  if (selection.kind === 'predicate') return matchesFilter(deal, selection.filter)
  return selection.ids.has(deal.id)
}
