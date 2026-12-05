import CloseRounded from '@mui/icons-material/CloseRounded'
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded'
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded'
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded'
import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { alpha } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useCallback, useState } from 'react'
import type { Stage } from '../../utils/types'
import { BULK_MOVE_SELECT_ID } from '../../hooks/useKeyboard'
import { useStore } from '../../store'
import Spinner from '../common/Spinner/Spinner'
import { selectionCount, selectionPredicate } from '../../store/selectionSlice'
import StageChip from './StageChip'
import StageMenu from './StageMenu'

// Data in:   none (reads selectionSlice + dealsSlice directly)
// Events out: none — writes via dealsSlice.runBulkMove / selectionSlice actions
// Replaces the filter toolbar (same 52px slot) whenever something's selected.
// Always confirms before a bulk write (SPEC §8.2) — the "Move to stage" pick
// opens a Cancel/Move dialog for every count, not just large ones.
function BulkBar() {
  const [stageMenuAnchor, setStageMenuAnchor] = useState<HTMLElement | null>(null)
  const [pendingStage, setPendingStage] = useState<Stage | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const rows = useStore((s) => s.rows)
  const total = useStore((s) => s.total)
  const selection = useStore((s) => s.selection)
  const clearSelection = useStore((s) => s.clearSelection)
  const selectAllInFilter = useStore((s) => s.selectAllInFilter)
  const setSelectionIds = useStore((s) => s.setSelectionIds)
  const runBulkMove = useStore((s) => s.runBulkMove)

  const count = selectionCount(selection)
  const allMatching = selection.kind === 'predicate'

  const handleOpenStageMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => setStageMenuAnchor(event.currentTarget),
    [],
  )
  const handleCloseStageMenu = useCallback(() => setStageMenuAnchor(null), [])

  const handlePickStage = useCallback((stage: Stage) => setPendingStage(stage), [])
  const handleCancelConfirm = useCallback(() => {
    if (isSubmitting) return
    setPendingStage(null)
  }, [isSubmitting])

  const handleConfirm = useCallback(async () => {
    if (!pendingStage) return
    setIsSubmitting(true)
    await runBulkMove(selectionPredicate(selection), pendingStage, count)
    setIsSubmitting(false)
    setPendingStage(null)
  }, [pendingStage, selection, count, runBulkMove])

  const handleSelectOnlyLoaded = useCallback(
    () => setSelectionIds(new Set(rows.map((r) => r.id))),
    [rows, setSelectionIds],
  )

  if (count === 0) return null

  return (
    <Stack
      direction="row"
      sx={(t) => ({
        alignItems: 'center',
        height: 52,
        px: 1.75,
        gap: 1,
        bgcolor: alpha(t.palette.primary.main, 0.08),
        borderBottom: `1px solid ${alpha(t.palette.primary.main, 0.25)}`,
      })}
    >
      <IconButton
        size="small"
        onClick={clearSelection}
        aria-label="Clear selection"
        sx={{ width: 28, height: 28, color: 'primary.main' }}
      >
        <CloseRounded fontSize="small" />
      </IconButton>

      <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'primary.main' }}>
        {count.toLocaleString()} selected
      </Typography>

      {allMatching ? (
        <>
          <Typography sx={{ fontSize: 12, color: 'primary.main' }}>
            All {total.toLocaleString()} matching selected
          </Typography>
          <Link component="button" variant="caption" underline="hover" onClick={handleSelectOnlyLoaded}>
            Select only loaded
          </Link>
        </>
      ) : (
        <Link component="button" variant="caption" underline="hover" onClick={selectAllInFilter}>
          Select all {total.toLocaleString()} matching
        </Link>
      )}

      <Divider orientation="vertical" sx={(t) => ({ height: 20, borderColor: alpha(t.palette.primary.main, 0.25) })} />

      <MuiButton
        id={BULK_MOVE_SELECT_ID}
        variant="outlined"
        size="small"
        onClick={handleOpenStageMenu}
        aria-haspopup="menu"
        aria-expanded={stageMenuAnchor !== null}
        startIcon={<SwapHorizRounded sx={{ fontSize: 16, color: 'text.secondary' }} />}
        endIcon={
          <KeyboardArrowDownRounded
            sx={{
              fontSize: 18,
              transition: 'transform 150ms',
              transform: stageMenuAnchor !== null ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          />
        }
        sx={{
          height: 30,
          borderRadius: '8px',
          textTransform: 'none',
          fontSize: 13,
          bgcolor: 'background.paper',
          borderColor: 'divider',
          color: 'text.primary',
          '&:hover': { borderColor: 'divider', bgcolor: 'background.paper' },
        }}
      >
        Move to stage
      </MuiButton>

      <Box sx={{ flex: 1 }} />

      <Link component="button" variant="caption" underline="hover" sx={{ fontSize: 12 }} onClick={clearSelection}>
        Clear selection
      </Link>

      <StageMenu
        anchorEl={stageMenuAnchor}
        header={`Move ${count.toLocaleString()} ${count === 1 ? 'company' : 'companies'} to`}
        onPick={handlePickStage}
        onClose={handleCloseStageMenu}
      />

      <Dialog
        open={pendingStage !== null}
        onClose={(_event, reason) => {
          if (isSubmitting || reason === 'backdropClick' || reason === 'escapeKeyDown') return
          handleCancelConfirm()
        }}
        aria-labelledby="bulk-move-confirm-title"
        aria-describedby="bulk-move-confirm-description bulk-move-confirm-warning"
        aria-busy={isSubmitting || undefined}
        slotProps={{ paper: { sx: { width: 400, borderRadius: 3, border: '1px solid', borderColor: 'divider' } } }}
      >
        <Box sx={{ px: 2.5, pt: 2.5 }}>
          <Typography id="bulk-move-confirm-title" sx={{ fontSize: 17, fontWeight: 600 }}>
            Move {count.toLocaleString()} {count === 1 ? 'company' : 'companies'}?
          </Typography>

          <Box
            id="bulk-move-confirm-description"
            sx={{
              mt: 1.25,
              fontSize: 13,
              color: 'text.secondary',
              lineHeight: 1.6,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 0.5,
            }}
          >
            {allMatching
              ? 'All companies matching your filter will move to'
              : `${count.toLocaleString()} selected companies will move to`}
            {pendingStage && <StageChip stage={pendingStage} />}
          </Box>

          <Box
            id="bulk-move-confirm-warning"
            sx={{ mt: 1.25, fontSize: 13, color: 'warning.dark', display: 'flex', gap: 0.75, alignItems: 'center' }}
          >
            <WarningAmberRounded sx={{ fontSize: 15 }} />
            This can&apos;t be undone in one step.
          </Box>
        </Box>

        <Box
          sx={{
            mt: 2.5,
            px: 2.5,
            py: 1.75,
            borderTop: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 1,
          }}
        >
          <MuiButton
            autoFocus
            variant="outlined"
            size="small"
            disabled={isSubmitting}
            onClick={handleCancelConfirm}
            sx={{ textTransform: 'none' }}
          >
            Cancel
          </MuiButton>
          <MuiButton
            variant="contained"
            size="small"
            disableElevation
            disabled={isSubmitting}
            onClick={handleConfirm}
            startIcon={isSubmitting ? <Spinner size={13} label="Moving" /> : undefined}
            sx={{ textTransform: 'none' }}
          >
            {isSubmitting ? 'Moving…' : `Move ${count.toLocaleString()}`}
          </MuiButton>
        </Box>
      </Dialog>
    </Stack>
  )
}

export default BulkBar
