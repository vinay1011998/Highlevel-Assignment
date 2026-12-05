import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../../store'
import FilterBar from './FilterBar'

// The active-filter chips (FilterChips, rendered separately now) are also
// role="button" — disambiguate from the FilterPill trigger via aria-haspopup,
// which only the trigger has.
function getFilterPill(name: RegExp) {
  return screen.getAllByRole('button', { name }).find((el) => el.getAttribute('aria-haspopup') === 'menu')!
}

describe('FilterBar', () => {
  beforeEach(() => {
    useStore.setState({
      stageFilter: [],
      typeFilter: null,
      segmentFilter: null,
      search: '',
      total: 11,
      counts: {
        new_lead: 3,
        contacted: 1,
        demo_done: 0,
        proposal_sent: 0,
        negotiation: 5,
        won: 0,
        lost: 2,
      },
    })
  })

  it('opens the Stage menu and shows live counts per stage', async () => {
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Stage/))

    expect(screen.getByRole('menuitem', { name: /new lead/i })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /negotiation/i })).toBeInTheDocument()
  })

  it('checking multiple stages selects all of them and keeps the menu open', async () => {
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Stage/))
    await userEvent.click(screen.getByRole('menuitem', { name: /new lead/i }))
    await userEvent.click(screen.getByRole('menuitem', { name: /negotiation/i }))

    expect(useStore.getState().stageFilter).toEqual(['new_lead', 'negotiation'])
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('unchecking a selected stage removes just that one', async () => {
    useStore.setState({ stageFilter: ['new_lead', 'negotiation'] })
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Stage/))
    await userEvent.click(screen.getByRole('menuitem', { name: /new lead/i }))

    expect(useStore.getState().stageFilter).toEqual(['negotiation'])
  })

  it('clearing the Stage menu resets to no stages selected', async () => {
    useStore.setState({ stageFilter: ['new_lead', 'negotiation'] })
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Stage/))
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

    expect(useStore.getState().stageFilter).toEqual([])
  })

  it('updates the type filter by picking a menu row', async () => {
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Type/))
    await userEvent.click(screen.getByRole('menuitem', { name: /renewal/i }))

    expect(useStore.getState().typeFilter).toBe('renewal')
  })

  it('updates the segment filter by picking a menu row', async () => {
    render(<FilterBar />)
    await userEvent.click(getFilterPill(/Segment/))
    await userEvent.click(screen.getByRole('menuitem', { name: /enterprise/i }))

    expect(useStore.getState().segmentFilter).toBe('enterprise')
  })

  it('updates the search box', async () => {
    render(<FilterBar />)
    await userEvent.type(screen.getByPlaceholderText('Search company'), 'orbit')
    expect(useStore.getState().search).toBe('orbit')
  })
})
