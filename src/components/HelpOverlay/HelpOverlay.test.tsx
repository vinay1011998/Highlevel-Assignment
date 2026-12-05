import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../../store'
import HelpOverlay from './HelpOverlay'

describe('HelpOverlay', () => {
  beforeEach(() => {
    useStore.setState({ isHelpOpen: false })
  })

  it('renders nothing when closed', () => {
    render(<HelpOverlay />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lists the full keymap when open', () => {
    useStore.setState({ isHelpOpen: true })
    render(<HelpOverlay />)
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
    expect(screen.getByText('Move row focus')).toBeInTheDocument()
    expect(screen.getByText('Toggle-select focused row')).toBeInTheDocument()
    expect(screen.getByText('Retry focused failed save')).toBeInTheDocument()
  })
})
