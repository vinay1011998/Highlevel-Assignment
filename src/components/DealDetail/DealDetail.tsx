import CloseRounded from '@mui/icons-material/CloseRounded'
import MuiAvatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'
import { alpha } from '@mui/material/styles'
import { useCallback } from 'react'
import { toneFor } from '../../utils/avatarColor'
import { formatCompactINR } from '../../utils/currency'
import { SEGMENT_LABELS, TYPE_LABELS } from '../../utils/dealFields'
import { priorityOf } from '../../utils/priority'
import { sentenceCase } from '../../utils/stages'
import { formatDate, relativeTime } from '../../utils/time'
import { useRepLookup } from '../../hooks/useRepLookup'
import { useStore } from '../../store'
import PriorityChip from '../DealTable/PriorityChip'
import StageChip from '../DealTable/StageChip'

const EMPTY_MESSAGE = 'This deal is no longer in view.'
const TITLE_ID = 'deal-detail-title'

const PAPER_SX = {
  width: 440,
  borderRadius: 3,
  overflow: 'hidden',
  border: '1px solid',
  borderColor: 'divider',
}

const DETAIL_ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  py: 1.25,
  fontSize: 13,
  '&:not(:first-of-type)': { borderTop: '1px solid', borderColor: 'divider' },
}

const DETAIL_LABEL_SX = { width: 120, flexShrink: 0, color: 'text.secondary' }

const STAT_TILE_SX = { bgcolor: 'action.hover', borderRadius: 2, px: 1.5, py: 1.25 }
const STAT_LABEL_SX = { fontSize: 12, color: 'text.secondary' }
const STAT_VALUE_SX = { fontSize: 20, fontWeight: 600 }

// Data in:   none (reads uiSlice.detailDealId + dealsSlice.rows directly)
// Events out: none (closes via uiSlice.setDetailDealId; moves via dealsSlice.moveDeal)
// Read-only full-field view of a deal, opened with Enter / a row click (SPEC §12).
// Reuses the table's own StageChip/PriorityChip/toneFor/formatCompactINR so
// this view never drifts from how the row itself looks.
function DealDetail() {
  const detailDealId = useStore((s) => s.detailDealId)
  const rows = useStore((s) => s.rows)
  const setDetailDealId = useStore((s) => s.setDetailDealId)
  const repLookup = useRepLookup()

  const deal = detailDealId ? rows.find((row) => row.id === detailDealId) : undefined

  const handleClose = useCallback(() => setDetailDealId(null), [setDetailDealId])

  const renderHeader = () => {
    if (!deal) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 2.5, pt: 2.5, pb: 2 }}>
          <Box id={TITLE_ID} sx={{ flex: 1, fontSize: 18, fontWeight: 600, color: 'text.primary' }}>
            Deal
          </Box>
          <IconButton autoFocus size="small" onClick={handleClose} aria-label="Close" sx={{ color: 'text.disabled' }}>
            <CloseRounded fontSize="small" />
          </IconButton>
        </Box>
      )
    }

    const tone = toneFor(deal.company)
    return (
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 2.5, pt: 2.5, pb: 2 }}>
        <MuiAvatar
          variant="rounded"
          sx={(t) => ({
            width: 40,
            height: 40,
            fontSize: 14,
            fontWeight: 600,
            borderRadius: 2,
            flexShrink: 0,
            bgcolor: alpha(t.palette[tone].main, 0.14),
            color: t.palette[tone].dark,
          })}
        >
          {deal.company.slice(0, 2).toUpperCase()}
        </MuiAvatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box id={TITLE_ID} sx={{ fontSize: 18, fontWeight: 600, color: 'text.primary' }}>
            {deal.company}
          </Box>
          <Box sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>
            {SEGMENT_LABELS[deal.segment]} · {TYPE_LABELS[deal.type]}
          </Box>
        </Box>
        <IconButton autoFocus size="small" onClick={handleClose} aria-label="Close" sx={{ color: 'text.disabled' }}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </Box>
    )
  }

  const renderStatusRow = () => {
    if (!deal) return null
    const priority = priorityOf(deal)
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.5, pb: 2 }}>
        <StageChip stage={deal.stage} />
        <PriorityChip bucket={priority.bucket} />
        <Box sx={{ fontSize: 12, color: 'text.disabled' }}>score {priority.score.toFixed(2)}</Box>
      </Box>
    )
  }

  const renderStatTiles = () => {
    if (!deal) return null
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, px: 2.5, pb: 2 }}>
        <Box sx={STAT_TILE_SX}>
          <Box sx={STAT_LABEL_SX}>Amount</Box>
          <Box sx={STAT_VALUE_SX}>{formatCompactINR(deal.amount)}</Box>
        </Box>
        <Box sx={STAT_TILE_SX}>
          <Box sx={STAT_LABEL_SX}>Licenses</Box>
          <Box sx={STAT_VALUE_SX}>{deal.licenses.toLocaleString('en-IN')}</Box>
        </Box>
      </Box>
    )
  }

  const renderDetailsList = () => {
    if (!deal) return <Box sx={{ px: 2.5, pt: 1, pb: 2.5 }}>{EMPTY_MESSAGE}</Box>

    const owner = repLookup.get(deal.ownerId)
    return (
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 2.5, pt: 0.5, pb: 1.5 }}>
        <Box sx={DETAIL_ROW_SX}>
          <Box sx={DETAIL_LABEL_SX}>Owner</Box>
          {owner ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <MuiAvatar
                sx={(t) => ({
                  width: 22,
                  height: 22,
                  fontSize: 10,
                  fontWeight: 700,
                  bgcolor: alpha(t.palette[toneFor(owner.id)].main, 0.15),
                  color: t.palette[toneFor(owner.id)].dark,
                })}
              >
                {owner.avatar}
              </MuiAvatar>
              <span>{owner.name}</span>
              <Box component="span" sx={{ fontSize: 11, color: 'text.disabled' }}>
                {sentenceCase(owner.level)}
              </Box>
            </Box>
          ) : (
            deal.ownerId
          )}
        </Box>
        <Box sx={DETAIL_ROW_SX}>
          <Box sx={DETAIL_LABEL_SX}>Last activity</Box>
          <Box>
            {relativeTime(deal.lastActivityAt)}
            <Box component="span" sx={{ color: 'text.disabled' }}> · {formatDate(deal.lastActivityAt)}</Box>
          </Box>
        </Box>
        <Box sx={DETAIL_ROW_SX}>
          <Box sx={DETAIL_LABEL_SX}>Created</Box>
          <Box>{formatDate(deal.createdAt)}</Box>
        </Box>
      </Box>
    )
  }

  return (
    <Dialog
      open={detailDealId !== null}
      onClose={handleClose}
      maxWidth={false}
      aria-labelledby={TITLE_ID}
      slotProps={{ paper: { sx: PAPER_SX } }}
    >
      {renderHeader()}
      {renderStatusRow()}
      {renderStatTiles()}
      {renderDetailsList()}
    </Dialog>
  )
}

export default DealDetail
