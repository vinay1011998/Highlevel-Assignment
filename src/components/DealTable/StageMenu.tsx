import CheckRounded from '@mui/icons-material/CheckRounded'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { sentenceCase, STAGE_LABELS, STAGE_ORDER, STAGE_STYLE } from '../../utils/stages'
import type { Stage } from '../../utils/types'

const PAPER_SX = {
  width: 200,
  mt: 0.5,
  p: 0.75,
  borderRadius: '12px',
  border: '1px solid',
  borderColor: 'divider',
  boxShadow: '0 12px 32px rgba(16,24,40,.12), 0 2px 6px rgba(16,24,40,.06)',
}

// Data in:   anchorEl (null = closed), a header line, and the row's current
//            stage (undefined for the bulk case — a mixed selection has no
//            single "current" stage to highlight/no-op against)
// Events out: onPick(stage), onClose()
// Shared by Row's single-row trigger AND BulkBar's "Move to stage" trigger —
// ONE instance each, not one per row (at 50k rows, a Menu per row would be
// 50k Popper/Modal instances for a control only one ever uses at a time).

function StageMenu({
  anchorEl,
  header,
  currentStage,
  onPick,
  onClose,
}: {
  anchorEl: HTMLElement | null
  header: string
  currentStage?: Stage
  onPick: (stage: Stage) => void
  onClose: () => void
}) {
  const handlePick = (stage: Stage) => {
    onClose()
    // Clicking the current stage is a no-op move — just close. (Bulk picks
    // have no currentStage, so this never short-circuits for them.)
    if (stage !== currentStage) onPick(stage)
  }

  return (
    <Menu
      anchorEl={anchorEl}
      open={anchorEl !== null}
      onClose={onClose}
      aria-label={header}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: PAPER_SX }, list: { sx: { py: 0 } } }}
    >
      <Typography aria-hidden sx={{ fontSize: 11, color: 'text.disabled', px: 1, lineHeight: '28px' }}>
        {header}
      </Typography>
      {STAGE_ORDER.map((stage) => {
        const isCurrent = currentStage === stage
        const style = STAGE_STYLE[stage]
        return (
          <Box key={stage}>
            <MenuItem
              dense
              role="menuitemradio"
              aria-checked={isCurrent}
              onClick={() => handlePick(stage)}
              sx={{
                minHeight: 32,
                px: 1,
                borderRadius: '8px',
                fontSize: 13,
                gap: 1.25,
                ...(isCurrent && { bgcolor: 'action.selected' }),
              }}
            >
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: style.dot, flexShrink: 0 }} />
              {sentenceCase(STAGE_LABELS[stage])}
              {isCurrent && <CheckRounded sx={{ fontSize: 16, color: 'primary.main', ml: 'auto' }} />}
            </MenuItem>
            {stage === 'negotiation' && <Divider sx={{ my: 0.5 }} />}
          </Box>
        )
      })}
    </Menu>
  )
}

export default StageMenu
