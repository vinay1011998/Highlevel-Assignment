import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import StageMenu from './StageMenu'

// A real anchor element — MUI's Menu/Popper needs a mounted DOM node.
function renderOpen(currentStage: Parameters<typeof StageMenu>[0]['currentStage'], onPick = vi.fn(), onClose = vi.fn()) {
  const anchorEl = document.createElement('button')
  document.body.appendChild(anchorEl)
  return {
    ...render(
      <StageMenu anchorEl={anchorEl} header="Move to stage" currentStage={currentStage} onPick={onPick} onClose={onClose} />,
    ),
    onPick,
    onClose,
  }
}

describe('StageMenu', () => {
  it('renders nothing open when anchorEl is null', () => {
    render(<StageMenu anchorEl={null} header="Move to stage" onPick={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('shows the given header and lists every stage in sentence case', () => {
    renderOpen('new_lead')
    expect(screen.getByText('Move to stage')).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: /New lead/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: /Demo done/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: /Proposal sent/ })).toBeInTheDocument()
  })

  it('shows a custom header (used by the bulk "Move N companies to" trigger)', () => {
    const anchorEl = document.createElement('button')
    document.body.appendChild(anchorEl)
    render(<StageMenu anchorEl={anchorEl} header="Move 3 companies to" onPick={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('Move 3 companies to')).toBeInTheDocument()
  })

  it('marks the current stage checked and aria-checked, the rest not', () => {
    renderOpen('demo_done')
    expect(screen.getByRole('menuitemradio', { name: /Demo done/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('menuitemradio', { name: /New lead/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('with no currentStage (bulk case), nothing is marked checked', () => {
    renderOpen(undefined)
    expect(screen.getByRole('menuitemradio', { name: /New lead/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('picking a different stage calls onPick with it and closes', async () => {
    const { onPick, onClose } = renderOpen('new_lead')
    await userEvent.click(screen.getByRole('menuitemradio', { name: /Negotiation/ }))

    expect(onPick).toHaveBeenCalledWith('negotiation')
    expect(onClose).toHaveBeenCalled()
  })

  it('clicking the already-current stage only closes, without calling onPick', async () => {
    const { onPick, onClose } = renderOpen('new_lead')
    await userEvent.click(screen.getByRole('menuitemradio', { name: /New lead/ }))

    expect(onPick).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
