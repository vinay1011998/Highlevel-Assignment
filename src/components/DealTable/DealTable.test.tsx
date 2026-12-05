import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal } from '../../utils/types'
import { useStore } from '../../store'
import DealTable from './DealTable'

function makeDeal(index: number): Deal {
  const ownerId = useStore.getState().reps[0].id
  return {
    id: `deal-${index}`,
    company: `Company ${index}`,
    ownerId,
    stage: 'negotiation',
    type: index % 2 === 0 ? 'new' : 'renewal',
    segment: index % 3 === 0 ? 'enterprise' : 'smb',
    amount: 100_000 + index,
    licenses: 10,
    lastActivityAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
  }
}

function setRows(count: number) {
  const rows = Array.from({ length: count }, (_, i) => makeDeal(i))
  useStore.setState({
    rows,
    total: rows.length,
    status: 'idle',
    changedIds: new Set(),
    selection: { kind: 'ids', ids: new Set() },
    counts: {
      new_lead: 0,
      contacted: 0,
      demo_done: 0,
      proposal_sent: 0,
      negotiation: rows.length,
      won: 0,
      lost: 0,
    },
    totalAmount: rows.reduce((sum, d) => sum + d.amount, 0),
    totalLicenses: rows.reduce((sum, d) => sum + d.licenses, 0),
  })
}

beforeEach(() => {
  // Force a real viewport size so the virtualizer computes a bounded window
  // instead of jsdom's default 0x0 element size.
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 1200 })
})

describe('DealTable', () => {
  it('renders visible rows with their data', () => {
    setRows(5)
    render(<DealTable />)
    expect(screen.getByText('Company 0')).toBeInTheDocument()
    expect(screen.getAllByText('₹1 L').length).toBeGreaterThan(0) // amounts ~100,000 shown compact (Indian L/Cr)
  })

  it('shows the empty message when there are no rows', () => {
    setRows(0)
    render(<DealTable />)
    expect(screen.getByText('No deals match the current filters.')).toBeInTheDocument()
  })

  it('shows the error message when loading failed', () => {
    useStore.setState({ rows: [], status: 'error' })
    render(<DealTable />)
    expect(screen.getByText('Something went wrong loading deals.')).toBeInTheDocument()
  })

  it('only mounts the visible rows even with 50,000 deals', () => {
    setRows(50_000)
    render(<DealTable />)
    const mountedRows = screen.getAllByRole('row').filter((el) => el.getAttribute('role') === 'row') // header + data rows
    // 600px viewport / 44px rows ~= 14 visible + overscan(10) each side; comfortably under 100.
    expect(mountedRows.length).toBeLessThan(100)
    expect(mountedRows.length).toBeGreaterThan(1)
  })

  it('shows no changed banner when nothing changed', () => {
    setRows(5)
    render(<DealTable />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows the "N changed — re-sort" banner and calls resort() on click', async () => {
    setRows(5)
    const rowIds = useStore.getState().rows.map((d) => d.id)
    useStore.setState({ changedIds: new Set([rowIds[0], rowIds[1]]) })
    const resort = vi.fn().mockResolvedValue(undefined)
    useStore.setState({ resort })

    render(<DealTable />)
    expect(screen.getByText('2 changed —', { exact: false })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Re-sort' }))
    expect(resort).toHaveBeenCalledTimes(1)
  })

  it('header checkbox starts unchecked and selects everything matching the filter on click', async () => {
    setRows(5)
    render(<DealTable />)
    const headerCheckbox = screen.getByLabelText('Select all matching the current filter')
    expect(headerCheckbox).not.toBeChecked()

    await userEvent.click(headerCheckbox)

    expect(useStore.getState().selection.kind).toBe('predicate')
    expect(headerCheckbox).toBeChecked()
  })

  it('header checkbox clears the selection when already fully selected', async () => {
    setRows(5)
    useStore.getState().selectAllInFilter()
    render(<DealTable />)
    const headerCheckbox = screen.getByLabelText('Select all matching the current filter')
    expect(headerCheckbox).toBeChecked()

    await userEvent.click(headerCheckbox)
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })

  it('header checkbox reads indeterminate when only some rows are individually selected', () => {
    setRows(5)
    const firstId = useStore.getState().rows[0].id
    useStore.getState().toggleSelected(firstId)
    render(<DealTable />)

    const headerCheckbox = screen.getByLabelText('Select all matching the current filter') as HTMLInputElement
    expect(headerCheckbox.indeterminate).toBe(true)
    expect(headerCheckbox.checked).toBe(false)
  })

  it('footer shows the match count (grand total from stage counts) and API-sourced Amount/Licenses totals', () => {
    setRows(5)
    render(<DealTable />)
    // All 5 rows are 'negotiation' (see setRows' counts fixture), so grand total == 5.
    expect(screen.getByText(/5 of 5 companies/)).toBeInTheDocument()
    expect(screen.getByText('₹5 L')).toBeInTheDocument() // 5 * ~100,000
    expect(screen.getByText('50')).toBeInTheDocument() // 5 * 10 licenses
  })

  it('the Actions header has no visible text but keeps an aria-label', () => {
    setRows(5)
    render(<DealTable />)
    const actionsHeader = screen.getByRole('columnheader', { name: 'Actions' })
    expect(actionsHeader).toHaveTextContent('')
  })

  it('clicking the Amount header sorts by amount', async () => {
    setRows(5)
    const setSort = vi.fn()
    useStore.setState({ setSort, sort: { by: 'score', dir: 'desc' } })
    render(<DealTable />)

    await userEvent.click(screen.getByText('Amount'))
    expect(setSort).toHaveBeenCalledWith({ by: 'amount', dir: 'desc' })
  })

  it('marks the active sort column with aria-sort', () => {
    setRows(5)
    useStore.setState({ sort: { by: 'amount', dir: 'desc' } })
    render(<DealTable />)
    const amountHeader = screen.getAllByRole('columnheader').find((el) => el.textContent?.includes('Amount'))!
    expect(amountHeader).toHaveAttribute('aria-sort', 'descending')
  })

  it('clicking the already-active sort column flips direction', async () => {
    setRows(5)
    const setSort = vi.fn()
    useStore.setState({ setSort, sort: { by: 'amount', dir: 'desc' } })
    render(<DealTable />)

    await userEvent.click(screen.getByText('Amount'))
    expect(setSort).toHaveBeenCalledWith({ by: 'amount', dir: 'asc' })
  })

  it('opens ONE shared stage menu per row click, picking a stage calls moveDeal and shows an Undo snackbar', async () => {
    setRows(3)
    const moveDeal = vi.fn()
    useStore.setState({ moveDeal })
    render(<DealTable />)
    const rows = useStore.getState().rows

    await userEvent.click(screen.getByLabelText(`Move ${rows[0].company}`))
    await userEvent.click(screen.getByRole('menuitemradio', { name: /Won/ }))

    expect(moveDeal).toHaveBeenCalledWith(rows[0].id, 'won')
    expect(await screen.findByText('Moved to Won')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('clicking Undo moves the row back to its stage before the pick', async () => {
    setRows(3)
    const moveDeal = vi.fn()
    useStore.setState({ moveDeal })
    render(<DealTable />)
    const rows = useStore.getState().rows // all seeded as 'negotiation'

    await userEvent.click(screen.getByLabelText(`Move ${rows[0].company}`))
    await userEvent.click(screen.getByRole('menuitemradio', { name: /Won/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

    expect(moveDeal).toHaveBeenNthCalledWith(1, rows[0].id, 'won')
    expect(moveDeal).toHaveBeenNthCalledWith(2, rows[0].id, 'negotiation')
  })

  it('clicking a second row\'s "..." replaces the shared menu instead of opening a new one', async () => {
    setRows(3)
    render(<DealTable />)
    const rows = useStore.getState().rows

    await userEvent.click(screen.getByLabelText(`Move ${rows[0].company}`))
    expect(screen.getAllByRole('menu')).toHaveLength(1)

    await userEvent.click(screen.getByLabelText(`Move ${rows[1].company}`))
    expect(screen.getAllByRole('menu')).toHaveLength(1)
  })
})
