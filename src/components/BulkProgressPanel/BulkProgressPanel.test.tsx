import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../../store'
import BulkProgressPanel from './BulkProgressPanel'

describe('BulkProgressPanel', () => {
  beforeEach(() => {
    useStore.setState({ bulkProgress: null })
  })

  it('renders nothing when there is no bulk move in progress', () => {
    const { container } = render(<BulkProgressPanel />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows live chunk progress while running', () => {
    useStore.setState({
      bulkProgress: {
        toStage: 'lost',
        totalChunks: 20,
        completedChunks: 7,
        totalMatched: 10_000,
        okCount: 9_800,
        failedIds: Array.from({ length: 200 }, (_, i) => `d${i}`),
        isRunning: true,
        isRetry: false,
      },
    })
    render(<BulkProgressPanel />)
    expect(screen.getByText('Moving to Lost')).toBeInTheDocument()
    expect(screen.getByText('chunk 7/20 · 9,800 ok · 200 failed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument() // no retry mid-flight
  })

  it('shows a Retry button for failures once finished, and calls retryBulkFailures', async () => {
    const retryBulkFailures = vi.fn().mockResolvedValue(undefined)
    useStore.setState({
      retryBulkFailures,
      bulkProgress: {
        toStage: 'lost',
        totalChunks: 1,
        completedChunks: 1,
        totalMatched: 10,
        okCount: 8,
        failedIds: ['d1', 'd2'],
        isRunning: false,
        isRetry: false,
      },
    })
    render(<BulkProgressPanel />)

    expect(screen.getByText('Done · 8 ok · 2 failed')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry 2 failed' }))
    expect(retryBulkFailures).toHaveBeenCalledTimes(1)
  })

  it('hides the Retry button once there are no failures left', () => {
    useStore.setState({
      bulkProgress: {
        toStage: 'won',
        totalChunks: 1,
        completedChunks: 1,
        totalMatched: 10,
        okCount: 10,
        failedIds: [],
        isRunning: false,
        isRetry: false,
      },
    })
    render(<BulkProgressPanel />)
    expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument()
  })

  it('Dismiss calls dismissBulkProgress', async () => {
    const dismissBulkProgress = vi.fn()
    useStore.setState({
      dismissBulkProgress,
      bulkProgress: {
        toStage: 'won',
        totalChunks: 1,
        completedChunks: 1,
        totalMatched: 10,
        okCount: 10,
        failedIds: [],
        isRunning: false,
        isRetry: false,
      },
    })
    render(<BulkProgressPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss bulk progress' }))
    expect(dismissBulkProgress).toHaveBeenCalledTimes(1)
  })

  it('labels a retry pass as "Retrying"', () => {
    useStore.setState({
      bulkProgress: {
        toStage: 'lost',
        totalChunks: 1,
        completedChunks: 1,
        totalMatched: 2,
        okCount: 2,
        failedIds: [],
        isRunning: false,
        isRetry: true,
      },
    })
    render(<BulkProgressPanel />)
    expect(screen.getByText('Retrying to Lost')).toBeInTheDocument()
  })
})
