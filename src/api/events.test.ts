import { describe, expect, it, vi } from 'vitest'
import { DealEventEmitter } from './events'

describe('DealEventEmitter', () => {
  it('delivers emitted events to subscribers', () => {
    const emitter = new DealEventEmitter()
    const cb = vi.fn()
    emitter.subscribe(cb)

    const event = { kind: 'updated' as const, actorId: 'rep-1', dealIds: ['deal-1'], summary: 'moved', at: '2026-12-04T00:00:00.000Z' }
    emitter.emit(event)

    expect(cb).toHaveBeenCalledWith(event)
  })

  it('stops delivering after unsubscribe', () => {
    const emitter = new DealEventEmitter()
    const cb = vi.fn()
    const unsubscribe = emitter.subscribe(cb)
    unsubscribe()

    emitter.emit({ kind: 'bulk', actorId: 'rep-2', dealIds: ['deal-2'], summary: 'bulk moved', at: '2026-12-04T00:00:00.000Z' })

    expect(cb).not.toHaveBeenCalled()
  })

  it('supports multiple independent subscribers', () => {
    const emitter = new DealEventEmitter()
    const a = vi.fn()
    const b = vi.fn()
    emitter.subscribe(a)
    emitter.subscribe(b)

    emitter.emit({ kind: 'updated', actorId: 'rep-1', dealIds: ['deal-1'], summary: 'moved', at: '2026-12-04T00:00:00.000Z' })

    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })
})
