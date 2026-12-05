import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded'
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Popover from '@mui/material/Popover'
import { alpha } from '@mui/material/styles'
import Tooltip from '@mui/material/Tooltip'
import { useCallback, useMemo, useState } from 'react'
import type { DealPriority, Level } from '../../utils/types'
import { useStore } from '../../store'
import PriorityChip from '../DealTable/PriorityChip'

type Priority = DealPriority['bucket']

const PAPER_SX = {
  mt: 1,
  width: 360,
  borderRadius: 3,
  overflow: 'hidden',
  border: (t: { palette: { divider: string } }) => `1px solid ${t.palette.divider}`,
  boxShadow: '0 12px 32px rgba(16,24,40,.12), 0 2px 6px rgba(16,24,40,.06)',
}

const PRIORITY_ORDER: Priority[] = ['P0', 'P1', 'P2', 'P3']

const RULES: Array<{ bold?: string; text: string }> = [
  { bold: 'P0', text: ' tickets. Pick the oldest first, then the highest amount.' },
  { text: 'Renewals close faster than new deals. If the amounts are about the same, do the renewal first.' },
  { text: 'Update every ticket you touched before the end of the day.' },
]

// Seniority order for the "Your focus by level" rows, highest first.
const LEVEL_ORDER: Level[] = ['lead', 'senior', 'intern']
const LEVEL_ROW_LABEL: Record<Level, string> = { lead: 'Leads', senior: 'Seniors', intern: 'Interns' }
const FOCUS_BY_LEVEL: Record<Level, Priority[]> = {
  lead: ['P0'],
  senior: ['P0', 'P1', 'P2'],
  intern: ['P0', 'P1', 'P2', 'P3'],
}

// Data in:   none (reads identitySlice for the current user's level directly)
// Events out: none — purely informational; "Ask AI" has no handler yet.
// Info-icon trigger in the FilterBar that opens a popover explaining today's
// prioritization rules, reusing the table's own PriorityChip for P0-P3.

function TodayGuidePopover() {
  // 3. State
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  const reps = useStore((s) => s.reps)
  const currentUserId = useStore((s) => s.currentUserId)

  // 5. Callbacks
  const handleToggle = useCallback(
    (event: React.MouseEvent<HTMLElement>) => setAnchorEl((prev) => (prev ? null : event.currentTarget)),
    [],
  )
  const handleClose = useCallback(() => setAnchorEl(null), [])

  // 6. Memos
  const currentLevel = useMemo(
    () => reps.find((rep) => rep.id === currentUserId)?.level,
    [reps, currentUserId],
  )

  const open = anchorEl !== null

  // 7. Render helpers
  const renderRules = () =>
    RULES.map((rule, index) => (
      <Box component="li" key={index} sx={{ display: 'flex', gap: 1.25, py: 0.75, fontSize: 13, lineHeight: 1.5, color: 'text.primary' }}>
        <Box
          sx={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            bgcolor: 'action.hover',
            fontSize: 11,
            fontWeight: 600,
            color: 'text.secondary',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
          }}
        >
          {index + 1}
        </Box>
        <Box component="span">
          {rule.bold && <Box component="span" sx={{ fontWeight: 600 }}>{rule.bold}</Box>}
          {rule.text}
        </Box>
      </Box>
    ))

  const renderPriorityOrder = () =>
    PRIORITY_ORDER.map((bucket, index) => (
      <Box key={bucket} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {index > 0 && <ChevronRightRounded sx={{ fontSize: 14, color: 'text.disabled' }} />}
        <PriorityChip bucket={bucket} />
      </Box>
    ))

  const renderFocusByLevel = () =>
    LEVEL_ORDER.map((level) => {
      const isCurrent = level === currentLevel
      const priorities = FOCUS_BY_LEVEL[level].join(', ')
      return (
        <Box
          key={level}
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            px: 1,
            py: 0.75,
            borderRadius: 1.5,
            fontSize: 13,
            ...(isCurrent && { bgcolor: (t) => alpha(t.palette.primary.main, 0.08) }),
          }}
        >
          <Box component="span" sx={isCurrent ? { color: 'primary.main', fontWeight: 600 } : undefined}>
            {LEVEL_ROW_LABEL[level]}
            {isCurrent && <Box component="span" sx={{ fontSize: 11, fontWeight: 400 }}> · you</Box>}
          </Box>
          <Box component="span" sx={{ fontSize: 12, color: isCurrent ? 'primary.main' : 'text.secondary' }}>
            {priorities}
          </Box>
        </Box>
      )
    })

  // 8. Single return
  return (
    <>
      <Tooltip title="What to do today">
        <IconButton
          size="small"
          onClick={handleToggle}
          aria-label="What to do today"
          sx={{
            width: 32,
            height: 32,
            ...(open
              ? {
                  bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                  color: 'primary.main',
                  border: (t) => `1px solid ${alpha(t.palette.primary.main, 0.3)}`,
                }
              : { color: 'text.secondary' }),
          }}
        >
          <InfoOutlined sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: PAPER_SX } }}
      >
        <Box sx={{ px: 2, pt: 1.75, pb: 0.5 }}>
          <Box sx={{ fontSize: 15, fontWeight: 600 }}>What to do today</Box>
          <Box sx={{ fontSize: 12, color: 'text.disabled', mt: 0.25 }}>Work through tickets in this order</Box>
        </Box>

        <Box component="ol" role="list" sx={{ px: 2, pt: 1, pb: 0.5, m: 0, listStyle: 'none' }}>
          {renderRules()}
        </Box>

        <Box sx={{ mx: 2, mt: 0.75, px: 1.5, py: 1.25, borderRadius: 2, bgcolor: 'action.hover' }}>
          <Box sx={{ fontSize: 12, color: 'text.secondary', mb: 0.75 }}>Priority order</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>{renderPriorityOrder()}</Box>
        </Box>

        <Box sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
          <Box sx={{ fontSize: 12, color: 'text.secondary', mb: 0.75 }}>Your focus by level</Box>
          {renderFocusByLevel()}
        </Box>

        <Box sx={{ mt: 1, px: 2, py: 1.5, borderTop: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ fontSize: 12, color: 'text.disabled', flex: 1 }}>Let AI rank your tickets</Box>
          <MuiButton
            variant="contained"
            size="small"
            disableElevation
            sx={{ textTransform: 'none' }}
            startIcon={<AutoAwesomeRounded sx={{ fontSize: 16 }} />}
          >
            Ask AI
          </MuiButton>
        </Box>
      </Popover>
    </>
  )
}

export default TodayGuidePopover
