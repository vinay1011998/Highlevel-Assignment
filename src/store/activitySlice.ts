import type { StateCreator } from 'zustand'
import type { DealEvent } from '../api/events'
import type { Stage } from '../utils/types'
import type { StoreState } from './index'

export type ActionStatus = 'pending' | 'done' | 'failed'

export interface MyAction {
  dealId: string
  company: string
  toStage: Stage
  status: ActionStatus
  at: string
}

export interface TeamUpdate {
  id: string
  kind: DealEvent['kind']
  actorId?: string
  company?: string
  toStage?: Stage
  fieldChanged?: string
  dealCount: number // dealIds.length — lets a bulk entry render "moved N deals" instead of the plain-text summary
  summary: string
  at: string
  read?: boolean
}

export interface BulkAction {
  id: string
  toStage: Stage
  totalOk: number
  totalFailed: number
  at: string
}

const MAX_TEAM_UPDATES = 50 // bell entries are plain summaries, not a 10k-entry log (SPEC §10)
const MAX_BULK_ACTIONS = 20

export interface ActivitySlice {
  // My Actions, keyed by dealId — latest attempt wins.
  myActions: Record<string, MyAction>
  // Team Updates — teammates' changes, newest first. A bulk event is already
  // one grouped entry (fakeApi emits a single event per bulk operation).
  teamUpdates: TeamUpdate[]
  // My own bulk moves — a tidy end summary, not a per-deal breakdown (SPEC §10).
  bulkActions: BulkAction[]
  recordActionPending: (dealId: string, company: string, toStage: Stage) => void
  recordActionDone: (dealId: string) => void
  recordActionFailed: (dealId: string) => void
  recordTeamUpdate: (event: DealEvent) => void
  recordBulkAction: (toStage: Stage, totalOk: number, totalFailed: number) => void
  markAllTeamUpdatesRead: () => void
}

export const createActivitySlice: StateCreator<StoreState, [], [], ActivitySlice> = (set) => ({
  myActions: {},
  teamUpdates: [],
  bulkActions: [],

  recordActionPending: (dealId, company, toStage) =>
    set((state) => ({
      myActions: {
        ...state.myActions,
        [dealId]: { dealId, company, toStage, status: 'pending', at: new Date().toISOString() },
      },
    })),

  recordActionDone: (dealId) =>
    set((state) => {
      const existing = state.myActions[dealId]
      if (!existing) return {}
      return { myActions: { ...state.myActions, [dealId]: { ...existing, status: 'done' } } }
    }),

  recordActionFailed: (dealId) =>
    set((state) => {
      const existing = state.myActions[dealId]
      if (!existing) return {}
      return { myActions: { ...state.myActions, [dealId]: { ...existing, status: 'failed' } } }
    }),

  recordTeamUpdate: (event) =>
    set((state) => {
      const entry: TeamUpdate = {
        id: `${event.at}-${event.dealIds[0] ?? 'bulk'}`,
        kind: event.kind,
        actorId: event.actorId,
        company: event.company,
        toStage: event.toStage,
        fieldChanged: event.fieldChanged,
        dealCount: event.dealIds.length,
        summary: event.summary,
        at: event.at,
        read: false,
      }
      return { teamUpdates: [entry, ...state.teamUpdates].slice(0, MAX_TEAM_UPDATES) }
    }),

  recordBulkAction: (toStage, totalOk, totalFailed) =>
    set((state) => {
      const at = new Date().toISOString()
      const entry: BulkAction = { id: `${at}-${toStage}`, toStage, totalOk, totalFailed, at }
      return { bulkActions: [entry, ...state.bulkActions].slice(0, MAX_BULK_ACTIONS) }
    }),

  markAllTeamUpdatesRead: () =>
    set((state) => ({ teamUpdates: state.teamUpdates.map((update) => ({ ...update, read: true })) })),
})
