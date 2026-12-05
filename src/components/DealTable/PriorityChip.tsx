import Box from '@mui/material/Box'
import { alpha, type Theme } from '@mui/material/styles'
import type { DealPriority } from '../../utils/types'

// Urgency ramp using MUI's semantic palette: red (most urgent) fading through
// orange/amber to light green (least urgent) — a deliberate exception to the
// app's blue/navy palette, since priority is meant to read as a stoplight.
const BUCKET_STYLE: Record<DealPriority['bucket'], (t: Theme) => { bg: string; fg: string }> = {
  P0: (t) => ({ bg: alpha(t.palette.error.main, 0.16), fg: t.palette.error.dark }),
  P1: (t) => ({ bg: alpha(t.palette.warning.main, 0.2), fg: t.palette.warning.dark }),
  P2: (t) => ({ bg: alpha(t.palette.warning.light, 0.3), fg: t.palette.warning.dark }),
  P3: (t) => ({ bg: alpha(t.palette.success.main, 0.16), fg: t.palette.success.dark }),
}

// Data in:   priority bucket
// Events out: none — read-only display badge.
function PriorityChip({ bucket }: { bucket: DealPriority['bucket'] }) {
  return (
    <Box
      component="span"
      sx={(t) => {
        const { bg, fg } = BUCKET_STYLE[bucket](t)
        return {
          display: 'inline-flex',
          alignItems: 'center',
          height: 20,
          px: 0.75,
          borderRadius: '5px',
          fontSize: 11,
          fontWeight: 600,
          bgcolor: bg,
          color: fg,
        }
      }}
    >
      {bucket}
    </Box>
  )
}

export default PriorityChip
