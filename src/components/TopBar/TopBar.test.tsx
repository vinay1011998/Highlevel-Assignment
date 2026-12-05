import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../../store'
import TopBar from './TopBar'

describe('TopBar', () => {
  beforeEach(() => {
    useStore.setState({ scope: 'mine', currentUserId: useStore.getState().reps[0].id })
  })

  it('shows the current identity', () => {
    render(<TopBar />)
    const rep = useStore.getState().reps[0]
    expect(screen.getByLabelText(rep.name)).toBeInTheDocument()
  })

  it('clicking a visible avatar switches identity directly, without opening a menu', async () => {
    render(<TopBar />)
    const reps = useStore.getState().reps
    // AvatarGroup only mounts the ones it actually shows (not hidden behind "+N").
    const visibleRep = reps.find((rep) => screen.queryByLabelText(rep.name) !== null)!

    await userEvent.click(screen.getByLabelText(visibleRep.name))

    expect(useStore.getState().currentUserId).toBe(visibleRep.id)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('clicking "+N" opens a menu listing only the hidden reps, and picking one switches identity', async () => {
    render(<TopBar />)
    const reps = useStore.getState().reps
    const hiddenRep = reps.find((rep) => screen.queryByLabelText(rep.name) === null)!

    await userEvent.click(screen.getByText(/^\+\d+$/))
    await userEvent.click(await screen.findByRole('option', { name: new RegExp(hiddenRep.name) }))

    expect(useStore.getState().currentUserId).toBe(hiddenRep.id)
  })

  it('toggles scope between Mine and All', async () => {
    render(<TopBar />)
    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(useStore.getState().scope).toBe('all')
    await userEvent.click(screen.getByRole('button', { name: 'Mine' }))
    expect(useStore.getState().scope).toBe('mine')
  })
})
