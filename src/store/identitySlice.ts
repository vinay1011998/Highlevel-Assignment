import type { StateCreator } from 'zustand'
import { reps } from '../api'
import type { Salesperson } from '../utils/types'
import type { StoreState } from './index'

export type Scope = 'mine' | 'all'

export interface IdentitySlice {
  reps: Salesperson[]
  currentUserId: string
  scope: Scope
  setCurrentUserId: (id: string) => void
  setScope: (scope: Scope) => void
}

export const createIdentitySlice: StateCreator<StoreState, [], [], IdentitySlice> = (set) => ({
  reps,
  currentUserId: reps[0]?.id ?? '',
  scope: 'mine',
  setCurrentUserId: (id) => set({ currentUserId: id }),
  setScope: (scope) => set({ scope }),
})
