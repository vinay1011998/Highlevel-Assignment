import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Deal } from '../../utils/types'
import { useStore } from '../../store'
import DealDetail from './DealDetail'

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'deal-1',
    company: 'Orbit Corp',
    ownerId: useStore.getState().reps[0].id,
    stage: 'negotiation',
    type: 'renewal',
    segment: 'enterprise',
    amount: 500_000,
    licenses: 42,
    lastActivityAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 3,
    ...overrides,
  }
}

describe('DealDetail', () => {
  beforeEach(() => {
    useStore.setState({ detailDealId: null, rows: [] })
  })

  it('renders nothing when no deal is selected', () => {
    render(<DealDetail />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the deal fields when detailDealId points at a loaded row', () => {
    const deal = makeDeal()
    useStore.setState({ detailDealId: deal.id, rows: [deal] })
    render(<DealDetail />)

    expect(screen.getByRole('dialog', { name: 'Orbit Corp' })).toBeInTheDocument()
    expect(screen.getByText('Negotiation')).toBeInTheDocument()
    expect(screen.getByText('₹5 L')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('shows a fallback message when the deal is no longer in view', () => {
    useStore.setState({ detailDealId: 'missing', rows: [] })
    render(<DealDetail />)
    expect(screen.getByText('This deal is no longer in view.')).toBeInTheDocument()
  })

  it('Close button clears detailDealId', async () => {
    const deal = makeDeal()
    useStore.setState({ detailDealId: deal.id, rows: [deal] })
    render(<DealDetail />)

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(useStore.getState().detailDealId).toBeNull()
  })
})
