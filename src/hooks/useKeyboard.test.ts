import { renderHook } from '@testing-library/react'
import type { Virtualizer } from '@tanstack/react-virtual'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal } from '../utils/types'
import { useStore } from '../store'
import { BULK_MOVE_SELECT_ID, SEARCH_INPUT_ID, STAGE_FILTER_ALL_ID, stageSelectId, useKeyboard } from './useKeyboard'

function makeDeal(id: string, overrides: Partial<Deal> = {}): Deal {
  return {
    id,
    company: `Company ${id}`,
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

function fakeVirtualizer(): { scrollToIndex: ReturnType<typeof vi.fn> } {
  return { scrollToIndex: vi.fn() }
}

function dispatchKey(key: string, opts: Partial<KeyboardEventInit> = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))
}

describe('useKeyboard', () => {
  const rows = [makeDeal('d1'), makeDeal('d2'), makeDeal('d3')]

  beforeEach(() => {
    useStore.setState({
      rows,
      selection: { kind: 'ids', ids: new Set() },
      focusedRowId: null,
      selectionAnchorId: null,
      isHelpOpen: false,
      detailDealId: null,
      failed: {},
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('ArrowDown focuses the first row and scrolls it into view when nothing was focused', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown')

    expect(useStore.getState().focusedRowId).toBe('d1')
    expect(virtualizer.scrollToIndex).toHaveBeenCalledWith(0, { align: 'auto' })
  })

  it('ArrowDown/ArrowUp move focus one row at a time, clamped to the row list', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // -> d1
    dispatchKey('ArrowDown') // -> d2
    expect(useStore.getState().focusedRowId).toBe('d2')

    dispatchKey('ArrowUp') // -> d1
    expect(useStore.getState().focusedRowId).toBe('d1')

    dispatchKey('ArrowUp') // clamp at first row
    expect(useStore.getState().focusedRowId).toBe('d1')
  })

  it('Space toggles selection on the focused row and sets the anchor', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // focus d1
    dispatchKey(' ')

    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1']) })
    expect(useStore.getState().selectionAnchorId).toBe('d1')

    dispatchKey(' ') // toggle off
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })

  it('Shift+ArrowDown extends a contiguous range from the anchor', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // focus d1 (anchor not yet set)
    dispatchKey('ArrowDown', { shiftKey: true }) // d1 -> d2, anchor becomes d1

    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1', 'd2']) })

    dispatchKey('ArrowDown', { shiftKey: true }) // extend to d3
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1', 'd2', 'd3']) })

    dispatchKey('ArrowUp', { shiftKey: true }) // shrink back to d1..d2
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1', 'd2']) })
  })

  it('Ctrl/Cmd+A selects everything matching the current filter', () => {
    const selectAllInFilter = vi.fn()
    useStore.setState({ selectAllInFilter })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('a', { ctrlKey: true })
    expect(selectAllInFilter).toHaveBeenCalledTimes(1)
  })

  it('Escape clears a non-empty selection', () => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1']) } })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('Escape')
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })

  it('Escape closes the help overlay before touching selection', () => {
    useStore.setState({ isHelpOpen: true, selection: { kind: 'ids', ids: new Set(['d1']) } })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('Escape')
    expect(useStore.getState().isHelpOpen).toBe(false)
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1']) }) // untouched this press
  })

  it('"?" toggles the help overlay', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('?')
    expect(useStore.getState().isHelpOpen).toBe(true)
    dispatchKey('?')
    expect(useStore.getState().isHelpOpen).toBe(false)
  })

  it('"/" focuses the search input', () => {
    const input = document.createElement('input')
    input.id = SEARCH_INPUT_ID
    document.body.appendChild(input)
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('/')
    expect(document.activeElement).toBe(input)
  })

  it('"f" focuses the "All" stage tab', () => {
    const button = document.createElement('button')
    button.id = STAGE_FILTER_ALL_ID
    document.body.appendChild(button)
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('f')
    expect(document.activeElement).toBe(button)
  })

  it('"m" focuses the focused row\'s stage select when nothing is selected', () => {
    const select = document.createElement('select')
    select.id = stageSelectId('d1')
    document.body.appendChild(select)
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // focus d1
    dispatchKey('m')
    expect(document.activeElement).toBe(select)
  })

  it('"m" focuses the bulk move select when a selection is active', () => {
    const select = document.createElement('select')
    select.id = BULK_MOVE_SELECT_ID
    document.body.appendChild(select)
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1', 'd2']) } })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown')
    dispatchKey('m')
    expect(document.activeElement).toBe(select)
  })

  it('"r" retries the focused row only if it has a failed move', () => {
    const retryMove = vi.fn()
    useStore.setState({ retryMove, failed: { d1: { toStage: 'lost', fromStage: 'new_lead' } } })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // focus d1
    dispatchKey('r')
    expect(retryMove).toHaveBeenCalledWith('d1')
  })

  it('"r" does nothing when the focused row has no failed move', () => {
    const retryMove = vi.fn()
    useStore.setState({ retryMove, failed: {} })
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown')
    dispatchKey('r')
    expect(retryMove).not.toHaveBeenCalled()
  })

  it('Enter opens the deal detail for the focused row', () => {
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    dispatchKey('ArrowDown') // focus d1
    dispatchKey('Enter')
    expect(useStore.getState().detailDealId).toBe('d1')
  })

  it('does not hijack arrow/space/m/r/enter while typing in a field', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    const virtualizer = fakeVirtualizer()
    renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(useStore.getState().focusedRowId).toBeNull()
  })

  it('removes the window listener on unmount', () => {
    const virtualizer = fakeVirtualizer()
    const { unmount } = renderHook(() => useKeyboard(virtualizer as unknown as Virtualizer<HTMLDivElement, Element>))
    unmount()

    dispatchKey('ArrowDown')
    expect(useStore.getState().focusedRowId).toBeNull()
  })
})
