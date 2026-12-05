import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONFIG } from '../../api/chaosConfig'
import type { Deal } from '../../utils/types'
import { useStore } from '../../store'
import Row from './Row'

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'deal-1',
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

// Row no longer owns the stage-list Menu (see StageMenu.test.tsx) — it just
// renders the "..." trigger and reports clicks up via onOpenStageMenu.
function renderRow(overrides: Partial<React.ComponentProps<typeof Row>> = {}) {
  const deal = overrides.deal ?? makeDeal()
  return render(
    <Row
      deal={deal}
      owner={undefined}
      top={0}
      isStageMenuOpen={false}
      onOpenStageMenu={vi.fn()}
      {...overrides}
    />,
  )
}

describe('Row', () => {
  const originalFailureRate = CONFIG.FAILURE_RATE
  const originalLatency = CONFIG.LATENCY_MS

  beforeEach(() => {
    CONFIG.LATENCY_MS = [0, 0]
    useStore.setState({ pending: {}, failed: {}, changedIds: new Set(), selection: { kind: 'ids', ids: new Set() } })
  })

  afterEach(() => {
    CONFIG.FAILURE_RATE = originalFailureRate
    CONFIG.LATENCY_MS = originalLatency
  })

  it('shows the amount in compact Indian L/Cr notation, with the exact value on hover', () => {
    const deal = makeDeal({ amount: 1_250_000 })
    renderRow({ deal })
    const amountCell = screen.getByText('₹12.5 L')
    expect(amountCell).toHaveAttribute('title', '₹12,50,000')
  })

  it('shows the current stage label + a "move" icon button when idle', () => {
    const deal = makeDeal()
    renderRow({ deal })
    expect(screen.getByText('New lead')).toBeInTheDocument()
    expect(screen.getByLabelText(`Move ${deal.company}`)).toBeInTheDocument()
  })

  it('shows a spinner and the target stage while a move is pending', () => {
    const deal = makeDeal()
    useStore.setState({ pending: { [deal.id]: { toStage: 'contacted', fromStage: 'new_lead' } } })
    renderRow({ deal })

    expect(screen.getByRole('status', { name: 'Saving' })).toBeInTheDocument()
    expect(screen.getByText('Contacted')).toBeInTheDocument()
    expect(screen.queryByLabelText(`Move ${deal.company}`)).not.toBeInTheDocument()
  })

  it('shows "Save failed" + Retry when a move failed', () => {
    const deal = makeDeal()
    useStore.setState({ failed: { [deal.id]: { toStage: 'contacted', fromStage: 'new_lead' } } })
    renderRow({ deal })

    expect(screen.getByText('Save failed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Retry move for ${deal.company}` })).toBeInTheDocument()
  })

  it('clicking Retry calls dealsSlice.retryMove and clears the failed overlay on success', async () => {
    const deal = makeDeal()
    useStore.setState({ rows: [deal], failed: { [deal.id]: { toStage: 'contacted', fromStage: 'new_lead' } } })
    renderRow({ deal })

    CONFIG.FAILURE_RATE = 0
    await userEvent.click(screen.getByRole('button', { name: `Retry move for ${deal.company}` }))

    expect(useStore.getState().failed[deal.id]).toBeUndefined()
    expect(useStore.getState().rows.find((d) => d.id === deal.id)?.stage).toBe('contacted')
  })

  it('clicking the "..." button reports its row id + anchor up via onOpenStageMenu, without bubbling to the row', async () => {
    const deal = makeDeal()
    const onOpenStageMenu = vi.fn()
    renderRow({ deal, onOpenStageMenu })

    const button = screen.getByLabelText(`Move ${deal.company}`)
    await userEvent.click(button)

    expect(onOpenStageMenu).toHaveBeenCalledWith(deal.id, button)
    // aria-haspopup/expanded are the a11y contract StageMenu's trigger needs.
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
  })

  it('reflects isStageMenuOpen in aria-expanded on the "..." button', () => {
    const deal = makeDeal()
    renderRow({ deal, isStageMenuOpen: true })
    expect(screen.getByLabelText(`Move ${deal.company}`)).toHaveAttribute('aria-expanded', 'true')
  })

  it('applies the changed-row highlight class when the deal is in changedIds', () => {
    const deal = makeDeal()
    useStore.setState({ changedIds: new Set([deal.id]) })
    const { container } = renderRow({ deal })

    expect(container.querySelector('[role="row"]')?.className).toMatch(/changed/)
  })

  it('does not apply the highlight class when the deal is not in changedIds', () => {
    const deal = makeDeal()
    const { container } = renderRow({ deal })

    expect(container.querySelector('[role="row"]')?.className).not.toMatch(/changed/)
  })

  it('reflects an ids-based selection in the checkbox', () => {
    const deal = makeDeal()
    useStore.setState({ selection: { kind: 'ids', ids: new Set([deal.id]) } })
    renderRow({ deal })
    expect(screen.getByLabelText(`Select ${deal.company}`)).toBeChecked()
  })

  it('reflects a predicate-based "select all" selection in the checkbox', () => {
    const deal = makeDeal({ stage: 'negotiation' })
    useStore.setState({ selection: { kind: 'predicate', filter: { stages: ['negotiation'] }, matchCount: 1 } })
    renderRow({ deal })
    expect(screen.getByLabelText(`Select ${deal.company}`)).toBeChecked()
  })

  it('clicking the checkbox calls selectionSlice.toggleSelected', async () => {
    const deal = makeDeal()
    renderRow({ deal })

    await userEvent.click(screen.getByLabelText(`Select ${deal.company}`))
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set([deal.id]) })

    await userEvent.click(screen.getByLabelText(`Select ${deal.company}`))
    expect(useStore.getState().selection).toEqual({ kind: 'ids', ids: new Set() })
  })
})
