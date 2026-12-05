import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../../store'
import ActivityCenter from './ActivityCenter'

describe('ActivityCenter', () => {
  beforeEach(() => {
    useStore.setState({ teamUpdates: [], myActions: {}, bulkActions: [] })
  })

  it('shows a badge with the team update count once there are updates', () => {
    useStore.setState({
      teamUpdates: [
        { id: '1', kind: 'updated', dealCount: 1, summary: 'Orbit Corp moved to negotiation', at: new Date().toISOString() },
      ],
    })
    render(<ActivityCenter />)
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('opens the panel and shows Team Updates by default', async () => {
    useStore.setState({
      teamUpdates: [{ id: '1', kind: 'bulk', dealCount: 3, summary: 'Moved 3 -> lost', at: new Date().toISOString() }],
    })
    render(<ActivityCenter />)
    await userEvent.click(screen.getByRole('button', { name: 'Activity' }))

    expect(screen.getByRole('dialog', { name: 'Activity' })).toBeInTheDocument()
    expect(screen.getByText('Moved 3 -> lost')).toBeInTheDocument()
  })

  it('switches to My Actions and shows a Retry button for a failed action', async () => {
    useStore.setState({
      myActions: {
        'deal-1': { dealId: 'deal-1', company: 'Orbit Corp', toStage: 'negotiation', status: 'failed', at: new Date().toISOString() },
      },
    })
    render(<ActivityCenter />)
    await userEvent.click(screen.getByRole('button', { name: 'Activity' }))
    await userEvent.click(screen.getByRole('tab', { name: /My Actions/ }))

    expect(screen.getByText('failed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry move for Orbit Corp' })).toBeInTheDocument()
  })

  it('clicking Retry in My Actions calls dealsSlice.retryMove', async () => {
    const retryMove = vi.fn().mockResolvedValue(undefined)
    useStore.setState({
      retryMove,
      myActions: {
        'deal-1': { dealId: 'deal-1', company: 'Orbit Corp', toStage: 'negotiation', status: 'failed', at: new Date().toISOString() },
      },
    })
    render(<ActivityCenter />)
    await userEvent.click(screen.getByRole('button', { name: 'Activity' }))
    await userEvent.click(screen.getByRole('tab', { name: /My Actions/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Retry move for Orbit Corp' }))

    expect(retryMove).toHaveBeenCalledWith('deal-1')
  })

  it('shows a bulk move summary (no per-deal drill-down) in My Actions', async () => {
    useStore.setState({
      bulkActions: [{ id: '1', toStage: 'lost', totalOk: 9_800, totalFailed: 200, at: new Date().toISOString() }],
    })
    render(<ActivityCenter />)
    await userEvent.click(screen.getByRole('button', { name: 'Activity' }))
    await userEvent.click(screen.getByRole('tab', { name: /My Actions/ }))

    expect(screen.getByText(/Moved 9,800/)).toBeInTheDocument()
    expect(screen.getByText(/Lost \(200 failed\)/)).toBeInTheDocument()
  })

  it('shows empty-state messages when there is nothing to show', async () => {
    render(<ActivityCenter />)
    await userEvent.click(screen.getByRole('button', { name: 'Activity' }))
    expect(screen.getByText('No team updates yet.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: /My Actions/ }))
    expect(screen.getByText('No actions yet.')).toBeInTheDocument()
  })
})
