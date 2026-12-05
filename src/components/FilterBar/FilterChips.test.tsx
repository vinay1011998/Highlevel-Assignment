import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../../store'
import FilterChips from './FilterChips'

describe('FilterChips', () => {
  beforeEach(() => {
    useStore.setState({ stageFilter: [], typeFilter: null, segmentFilter: null })
  })

  it('renders nothing when no filter is active', () => {
    const { container } = render(<FilterChips />)
    expect(container).toBeEmptyDOMElement()
  })

  it('groups selected stages into one chip, capped at "First +N" beyond two', () => {
    useStore.setState({ stageFilter: ['new_lead', 'contacted', 'negotiation'] })
    render(<FilterChips />)
    expect(screen.getByText('New Lead +2')).toBeInTheDocument()
  })

  it('shows a removable chip per active filter, and the delete button clears just that one', async () => {
    useStore.setState({ stageFilter: ['negotiation'], typeFilter: 'renewal' })
    render(<FilterChips />)

    expect(screen.getByText('Renewal')).toBeInTheDocument()

    const stageChip = screen.getByText('Negotiation').closest('.MuiChip-root')!
    await userEvent.click(stageChip.querySelector('[data-testid="CloseRoundedIcon"]')!)

    expect(useStore.getState().stageFilter).toEqual([])
    expect(useStore.getState().typeFilter).toBe('renewal')
  })

  it('"Clear all" resets every active filter', async () => {
    useStore.setState({ stageFilter: ['negotiation'], typeFilter: 'renewal', segmentFilter: 'enterprise' })
    render(<FilterChips />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(useStore.getState().stageFilter).toEqual([])
    expect(useStore.getState().typeFilter).toBeNull()
    expect(useStore.getState().segmentFilter).toBeNull()
  })
})
