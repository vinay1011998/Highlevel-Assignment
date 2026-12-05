import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../../store'
import BulkBar from './BulkBar'

describe('BulkBar', () => {
  beforeEach(() => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set() }, rows: [], total: 0 })
  })

  it('renders nothing when nothing is selected', () => {
    const { container } = render(<BulkBar />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the selected count for an ids selection', () => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1', 'd2']) } })
    render(<BulkBar />)
    expect(screen.getByText('2 selected')).toBeInTheDocument()
  })

  it('shows the selected count for a predicate selection', () => {
    useStore.setState({ selection: { kind: 'predicate', filter: {}, matchCount: 12_345 } })
    render(<BulkBar />)
    expect(screen.getByText('12,345 selected')).toBeInTheDocument()
  })

  it('the "Clear selection" icon button calls selectionSlice.clearSelection', async () => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1']) } })
    render(<BulkBar />)
    await userEvent.click(screen.getByLabelText('Clear selection'))
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })

  it('the "Clear selection" text link also calls selectionSlice.clearSelection', async () => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1']) } })
    render(<BulkBar />)
    await userEvent.click(screen.getByText('Clear selection'))
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })

  it('shows "Select all N matching" for an ids selection; clicking it calls selectAllInFilter', async () => {
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1']) }, total: 478 })
    render(<BulkBar />)
    await userEvent.click(screen.getByText('Select all 478 matching'))
    expect(useStore.getState().selection.kind).toBe('predicate')
  })

  it('when allMatching, shows "Select only loaded" which snapshots the loaded rows as an ids selection', async () => {
    useStore.setState({
      selection: { kind: 'predicate', filter: {}, matchCount: 2 },
      rows: [{ id: 'd1' }, { id: 'd2' }] as never,
      total: 2,
    })
    render(<BulkBar />)
    expect(screen.getByText('All 2 matching selected')).toBeInTheDocument()

    await userEvent.click(screen.getByText('Select only loaded'))
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set(['d1', 'd2']) })
  })

  it('picking a stage opens a confirm dialog before running the bulk move (always, regardless of count)', async () => {
    const runBulkMove = vi.fn().mockResolvedValue(undefined)
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1', 'd2']) }, runBulkMove })
    render(<BulkBar />)

    await userEvent.click(screen.getByRole('button', { name: /Move to stage/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /Lost/ }))

    expect(screen.getByRole('dialog', { name: 'Move 2 companies?' })).toBeInTheDocument()
    expect(screen.getByText(/selected companies will move to/)).toBeInTheDocument()
    expect(screen.getByText('Lost')).toBeInTheDocument()
    expect(runBulkMove).not.toHaveBeenCalled() // never writes before confirmation

    await userEvent.click(screen.getByRole('button', { name: 'Move 2' }))
    expect(runBulkMove).toHaveBeenCalledTimes(1)
    expect(runBulkMove.mock.calls[0][1]).toBe('lost')
    expect(runBulkMove.mock.calls[0][2]).toBe(2)
  })

  it('Cancel closes the dialog without running the bulk move', async () => {
    const runBulkMove = vi.fn().mockResolvedValue(undefined)
    useStore.setState({ selection: { kind: 'ids', ids: new Set(['d1']) }, runBulkMove })
    render(<BulkBar />)

    await userEvent.click(screen.getByRole('button', { name: /Move to stage/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /Won/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(runBulkMove).not.toHaveBeenCalled()
  })
})
