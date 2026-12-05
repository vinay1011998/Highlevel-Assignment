import type { Stage } from './types'

// Forward order; won/lost are terminal buckets reached from any stage.
export const STAGE_ORDER: Stage[] = [
  'new_lead',
  'contacted',
  'demo_done',
  'proposal_sent',
  'negotiation',
  'won',
  'lost',
]

export const STAGE_LABELS: Record<Stage, string> = {
  new_lead: 'New Lead',
  contacted: 'Contacted',
  demo_done: 'Demo Done',
  proposal_sent: 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

// MUI semantic palette key per stage — used for the FilterBar's stage dots.
// A distinct type from avatarColor's `Tone` (which is a random hash-based
// assignment); this one is a fixed, meaningful mapping onto stage identity.
export type StageTone = 'info' | 'secondary' | 'success' | 'warning' | 'error'
export const STAGE_TONE: Record<Stage, StageTone> = {
  new_lead: 'info',
  contacted: 'secondary',
  demo_done: 'success',
  proposal_sent: 'warning',
  negotiation: 'error',
  won: 'success',
  lost: 'error',
}

// Literal per-stage colors — shared by the Stage filter dropdown's dots,
// DealTable's stage chip, and the row's "move to stage" picker. Distinct from
// STAGE_TONE (MUI semantic palette keys, used only by ActivityCenter's stage
// chip). Dot/bg/text are all explicit, not computed via alpha()/darken(), so
// each stage gets a deliberately chosen tint rather than a derived one.
export interface StageStyle {
  dot: string
  bg: string
  text: string
}
export const STAGE_STYLE: Record<Stage, StageStyle> = {
  new_lead: { dot: '#378ADD', bg: '#E6F1FB', text: '#0C447C' },
  contacted: { dot: '#7F77DD', bg: '#EEEDFE', text: '#3C3489' },
  demo_done: { dot: '#1D9E75', bg: '#E1F5EE', text: '#085041' },
  proposal_sent: { dot: '#D4537E', bg: '#FBEAF0', text: '#72243E' },
  negotiation: { dot: '#EF9F27', bg: '#FAEEDA', text: '#633806' },
  won: { dot: '#639922', bg: '#EAF3DE', text: '#27500A' },
  lost: { dot: '#E24B4A', bg: '#FCEBEB', text: '#791F1F' },
}

// Moves may go in any direction between stages; only used for the tiebreak
// in priority scoring (later stage wins) and for "forward" ordering in the UI.
export function stageIndex(stage: Stage): number {
  return STAGE_ORDER.indexOf(stage)
}

// Display-only sentence case (e.g. "New Lead" -> "New lead"). Doesn't touch
// STAGE_LABELS itself, which stays Title Case for the stage-move menu and
// other call sites that already read fine that way.
export function sentenceCase(label: string): string {
  return label.charAt(0) + label.slice(1).toLowerCase()
}
