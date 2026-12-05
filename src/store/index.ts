import { create } from 'zustand'
import { createActivitySlice, type ActivitySlice } from './activitySlice'
import { createDealsSlice, type DealsSlice } from './dealsSlice'
import { createIdentitySlice, type IdentitySlice } from './identitySlice'
import { createSelectionSlice, type SelectionSlice } from './selectionSlice'
import { createUiSlice, type UiSlice } from './uiSlice'

export type StoreState = IdentitySlice & UiSlice & DealsSlice & ActivitySlice & SelectionSlice

export const useStore = create<StoreState>()((...a) => ({
  ...createIdentitySlice(...a),
  ...createUiSlice(...a),
  ...createDealsSlice(...a),
  ...createActivitySlice(...a),
  ...createSelectionSlice(...a),
}))
