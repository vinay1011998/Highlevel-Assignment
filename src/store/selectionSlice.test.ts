import { beforeEach, describe, expect, it } from 'vitest'
import type { Deal } from '../utils/types'
import { useStore } from './index'
import { isSelected, selectionCount, selectionPredicate } from './selectionSlice'

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'd1',
    company: 'Orbit Corp',
    ownerId: useStore.getState().reps[0].id,
    stage: 'new_lead',
    type: 'new',
    segment: 'smb',
    amount: 100_000,
    licenses: 10,
    lastActivityAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
    ...overrides,
  }
}

describe('selectionSlice', () => {
  beforeEach(() => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set() } })
  })

  it('toggles ids-based selection on and off', () => {
    useStore.getState().toggleSelected('d1')
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1']) })

    useStore.getState().toggleSelected('d2')
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1', 'd2']) })

    useStore.getState().toggleSelected('d1')
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d2']) })
  })

  it('selectAllInFilter switches to a predicate selection sized from dealsSlice.total — not a set of ids', () => {
    useStore.setState({
      scope: 'all',
      stageFilter: ['negotiation'],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      total: 12_345,
    })
    useStore.getState().selectAllInFilter()

    const selection = useStore.getState().selection
    expect(selection.kind).toBe('predicate')
    if (selection.kind === 'predicate') {
      expect(selection.matchCount).toBe(12_345)
      expect(selection.filter.stages).toEqual(['negotiation'])
      expect('ids' in selection).toBe(false) // no id list held at all
    }
  })

  it('a manual toggle after select-all drops back to a precise ids selection', () => {
    useStore.setState({ total: 100 })
    useStore.getState().selectAllInFilter()
    expect(useStore.getState().selection.kind).toBe('predicate')

    useStore.getState().toggleSelected('d1')
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1']) })
  })

  it('clearSelection resets to an empty ids selection', () => {
    useStore.setState({ total: 100 })
    useStore.getState().selectAllInFilter()
    useStore.getState().clearSelection()
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })
})

describe('selectionPredicate / selectionCount / isSelected', () => {
  it('ids selection matches by id', () => {
    const deal = makeDeal({ id: 'd1' })
    const selection = { kind: 'ids' as const, ids: new Set(['d1']) }
    expect(selectionPredicate(selection)(deal)).toBe(true)
    expect(selectionPredicate(selection)(makeDeal({ id: 'other' }))).toBe(false)
    expect(selectionCount(selection)).toBe(1)
    expect(isSelected(selection, deal)).toBe(true)
  })

  it('predicate selection matches by filter, and every matching row reads as selected', () => {
    const selection = { kind: 'predicate' as const, filter: { stages: ['negotiation' as const] }, matchCount: 42 }
    const matching = makeDeal({ stage: 'negotiation' })
    const nonMatching = makeDeal({ stage: 'lost' })

    expect(selectionPredicate(selection)(matching)).toBe(true)
    expect(selectionPredicate(selection)(nonMatching)).toBe(false)
    expect(selectionCount(selection)).toBe(42)
    expect(isSelected(selection, matching)).toBe(true)
    expect(isSelected(selection, nonMatching)).toBe(false)
  })
})
