import Box from '@mui/material/Box'
import MuiChip from '@mui/material/Chip'
import { sentenceCase, STAGE_LABELS, STAGE_STYLE } from '../../utils/stages'
import type { Stage } from '../../utils/types'

// Data in:   a stage
// Events out: none — read-only badge.
// The plain (non-pending/non-failed) stage chip — shared by the table row
// (which overlays its own pending-spinner / "Save failed" states on top) and
// DealDetail's status row.
function StageChip({ stage }: { stage: Stage }) {
  const style = STAGE_STYLE[stage]
  return (
    <MuiChip
      size="small"
      label={sentenceCase(STAGE_LABELS[stage])}
      icon={<Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: style.dot }} />}
      sx={{
        height: 22,
        fontSize: 11.5,
        borderRadius: 999,
        bgcolor: style.bg,
        color: style.text,
        '& .MuiChip-icon': { ml: '8px', mr: '-2px' },
      }}
    />
  )
}

export default StageChip
