import type { Stage } from '../utils/types'

export interface DealEvent {
  kind: 'updated' | 'bulk'
  actorId: string
  dealIds: string[]
  company?: string // target company name — only set for kind: 'updated' (a single deal)
  toStage?: Stage // set when this event is a stage move (single or bulk)
  fieldChanged?: string // set when kind: 'updated' changed a non-stage field, e.g. 'Deal value'
  summary: string // plain-text fallback, always present
  at: string // ISO
}
//pub-sub to determine which event got triggered and tell the people who are listening to these events

export type Unsubscribe = () => void

export class DealEventEmitter {
  private listeners = new Set<(event: DealEvent) => void>()

  subscribe(cb: (event: DealEvent) => void): Unsubscribe {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  emit(event: DealEvent): void {
    for (const listener of this.listeners) listener(event)
  }
}
