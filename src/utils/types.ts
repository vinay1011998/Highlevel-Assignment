export type Stage =
  | 'new_lead'
  | 'contacted'
  | 'demo_done'
  | 'proposal_sent'
  | 'negotiation'
  | 'won'
  | 'lost'

export type DealType = 'new' | 'renewal'
export type Segment = 'enterprise' | 'smb'
export type Level = 'intern' | 'senior' | 'lead'

export interface Deal {
  id: string
  company: string
  ownerId: string
  stage: Stage // last SERVER-CONFIRMED stage (source of truth)
  type: DealType
  segment: Segment
  amount: number // ₹
  licenses: number
  lastActivityAt: string // ISO; bumps on every stage change -> drives staleness
  createdAt: string
  updatedAt: string
  version: number // integer, for last-write-wins
}

export interface Salesperson {
  id: string
  name: string
  avatar: string // initials / color seed
  level: Level // stratifies assignment + display only (NOT permissions)
}

// DERIVED client-side, NEVER stored on the deal — see utils/priority.ts
export interface DealPriority {
  score: number // normalized 0..1
  bucket: 'P0' | 'P1' | 'P2' | 'P3'
}
