import type { StateCreator } from 'zustand'
import type { DealType, Segment, Stage } from '../utils/types'
import type { ListSort } from '../api/fakeApi'
import type { StoreState } from './index'

export interface UiSlice {
  stageFilter: Stage[] // empty = all stages
  typeFilter: DealType | null
  segmentFilter: Segment | null
  search: string
  sort: ListSort
  // Keyboard-grid interaction state (SPEC §12) — which row is focused, where a
  // Shift+arrow range-select started from, and which overlay (if any) is open.
  focusedRowId: string | null
  selectionAnchorId: string | null
  isHelpOpen: boolean
  detailDealId: string | null
  toggleStageFilter: (stage: Stage) => void
  clearStageFilter: () => void
  setTypeFilter: (type: DealType | null) => void
  setSegmentFilter: (segment: Segment | null) => void
  setSearch: (search: string) => void
  setSort: (sort: ListSort) => void
  setFocusedRowId: (id: string | null) => void
  setSelectionAnchorId: (id: string | null) => void
  setHelpOpen: (open: boolean) => void
  setDetailDealId: (id: string | null) => void
}

export const createUiSlice: StateCreator<StoreState, [], [], UiSlice> = (set) => ({
  stageFilter: [],
  typeFilter: null,
  segmentFilter: null,
  search: '',
  sort: { by: 'score', dir: 'desc' },
  focusedRowId: null,
  selectionAnchorId: null,
  isHelpOpen: false,
  detailDealId: null,
  toggleStageFilter: (stage) =>
    set((state) => ({
      stageFilter: state.stageFilter.includes(stage)
        ? state.stageFilter.filter((s) => s !== stage)
        : [...state.stageFilter, stage],
    })),
  clearStageFilter: () => set({ stageFilter: [] }),
  setTypeFilter: (type) => set({ typeFilter: type }),
  setSegmentFilter: (segment) => set({ segmentFilter: segment }),
  setSearch: (search) => set({ search }),
  setSort: (sort) => set({ sort }),
  setFocusedRowId: (id) => set({ focusedRowId: id }),
  setSelectionAnchorId: (id) => set({ selectionAnchorId: id }),
  setHelpOpen: (open) => set({ isHelpOpen: open }),
  setDetailDealId: (id) => set({ detailDealId: id }),
})
