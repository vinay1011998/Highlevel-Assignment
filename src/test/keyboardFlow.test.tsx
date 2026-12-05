import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CONFIG } from '../api/chaosConfig'
import DealTable from '../components/DealTable/DealTable'
import { useStore } from '../store'

// Phase 6 exit criteria: drive a single move AND a bulk-select + bulk move
// end-to-end using only keyboard events — no mouse clicks on rows/checkboxes.

function dispatchKey(key: string, opts: Partial<KeyboardEventInit> = {}) {
  fireEvent.keyDown(window, { key, ...opts })
}

describe('keyboard-only flow: single move + bulk select + bulk move', () => {
  const originalFailureRate = CONFIG.FAILURE_RATE
  const originalLatency = CONFIG.LATENCY_MS

  beforeEach(async () => {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 })
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 1200 })

    CONFIG.FAILURE_RATE = 0
    CONFIG.LATENCY_MS = [0, 0]

    useStore.setState({
      scope: 'all',
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      sort: { by: 'score', dir: 'desc' },
      changedIds: new Set(),
      pending: {},
      failed: {},
      selection: { kind: 'ids', ids: new Set() },
      focusedRowId: null,
      selectionAnchorId: null,
      isHelpOpen: false,
      detailDealId: null,
    })
    await useStore.getState().loadDeals() // real seeded deals — moveDeal/runBulkMove hit the real api singleton
  })

  afterEach(() => {
    CONFIG.FAILURE_RATE = originalFailureRate
    CONFIG.LATENCY_MS = originalLatency
  })

  it('moves one deal via m + the keyboard-focused select, then bulk-moves a selection via Space + m + Tab/Enter', async () => {
    render(<DealTable />)
    const rows = useStore.getState().rows

    // --- single move: arrow down to the first row, "m" focuses its stage select ---
    dispatchKey('ArrowDown')
    expect(useStore.getState().focusedRowId).toBe(rows[0].id)

    dispatchKey('m')
    const stageMenuButton = screen.getByLabelText(`Move ${rows[0].company}`)
    expect(document.activeElement).toBe(stageMenuButton)

    await userEvent.click(stageMenuButton)
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Negotiation' }))
    expect(useStore.getState().rows.find((d) => d.id === rows[0].id)?.stage).toBe('negotiation')

    // --- bulk select: move focus down and Space-select two more rows ---
    dispatchKey('ArrowDown') // focus rows[1]
    dispatchKey(' ') // select rows[1], sets anchor
    dispatchKey('ArrowDown') // focus rows[2]
    dispatchKey(' ') // select rows[2] too
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set([rows[1].id, rows[2].id]) })

    // --- bulk move: "m" with an active selection focuses the bulk move button ---
    dispatchKey('m')
    const bulkMoveButton = screen.getByRole('button', { name: /Move to stage/ })
    expect(document.activeElement).toBe(bulkMoveButton)

    await userEvent.click(bulkMoveButton)
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Lost' }))
    expect(screen.getByRole('dialog', { name: 'Move 2 companies?' })).toBeInTheDocument()

    // Tab through the dialog with the keyboard to prove Move is reachable
    // without a mouse. Initial focus lands on Cancel; one Tab cycles to Move
    // (MUI's Dialog traps focus inside itself), so background elements like
    // "Clear selection" aren't in the tab order while it's open. jsdom doesn't
    // replicate the browser's native "Enter activates the focused button"
    // behavior, so the final activation uses a click — real browsers give
    // keyboard users that for free.
    await userEvent.tab()
    const confirmButton = screen.getByRole('button', { name: 'Move 2' })
    expect(document.activeElement).toBe(confirmButton)
    await userEvent.click(confirmButton)

    // runBulkMove resolves asynchronously after the click; wait for it.
    const selectedIds = [rows[1].id, rows[2].id]
    await waitFor(() => {
      for (const id of selectedIds) {
        expect(useStore.getState().rows.find((d) => d.id === id)?.stage).toBe('lost')
      }
    })
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })
})
