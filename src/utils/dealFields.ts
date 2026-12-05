import type { DealType, Segment } from './types'

// Shared display labels for DealType/Segment — used by FilterBar's Type/
// Segment dropdowns and DealTable's company subtitle, so both read the same
// wording.
export const TYPE_LABELS: Record<DealType, string> = { new: 'New', renewal: 'Renewal' }
export const SEGMENT_LABELS: Record<Segment, string> = { enterprise: 'Enterprise', smb: 'Small Businesses' }
