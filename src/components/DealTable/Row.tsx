import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded'
import ReplayRounded from '@mui/icons-material/ReplayRounded'
import MuiAvatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import MuiChip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import { alpha } from '@mui/material/styles'
import Tooltip from '@mui/material/Tooltip'
import { useCallback } from 'react'
import { toneFor } from '../../utils/avatarColor'
import { formatCompactINR } from '../../utils/currency'
import { SEGMENT_LABELS, TYPE_LABELS } from '../../utils/dealFields'
import { priorityOf } from '../../utils/priority'
import { STAGE_LABELS } from '../../utils/stages'
import { relativeTime } from '../../utils/time'
import type { Deal, Salesperson } from '../../utils/types'
import { stageSelectId } from '../../hooks/useKeyboard'
import { ROW_HEIGHT } from '../../hooks/useVirtualRows'
import { useStore } from '../../store'
import { isSelected } from '../../store/selectionSlice'
import { Spinner } from '../common'
import styles from './DealTable.module.css'
import { COLUMN_TEMPLATE } from './columns'
import PriorityChip from './PriorityChip'
import StageChip from './StageChip'

// display:inline-flex (not MUI Avatar's default display:flex) so the Owner
// cell's text-align:center actually centers it, same as chips/buttons do.
const OWNER_AVATAR_SX = { width: 24, height: 24, fontSize: 10, fontWeight: 700, display: 'inline-flex' }

const EXACT_DATE_FORMAT = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const LICENSE_FORMAT = new Intl.NumberFormat('en-IN')

// Data in:   one deal + its resolved owner + its absolute top offset (virtualization);
//            isStageMenuOpen reflects DealTable's single shared stage menu.
// Events out: onOpenStageMenu(dealId, anchorEl) — DealTable owns the one shared
//             Menu (see StageMenu) rather than each row mounting its own.
interface RowProps {
  deal: Deal
  owner: Salesperson | undefined
  top: number
  isStageMenuOpen: boolean
  onOpenStageMenu: (dealId: string, anchorEl: HTMLElement) => void
}

function Row({ deal, owner, top, isStageMenuOpen, onOpenStageMenu }: RowProps) {
  // Narrow per-row selectors: a move only re-renders the one row involved,
  // not all mounted rows (see CLAUDE.md state-management rules).
  const pendingMove = useStore((s) => s.pending[deal.id])
  const failedMove = useStore((s) => s.failed[deal.id])
  const isChanged = useStore((s) => s.changedIds.has(deal.id))
  const isFocused = useStore((s) => s.focusedRowId === deal.id)
  const selected = useStore((s) => isSelected(s.selection, deal))
  const retryMove = useStore((s) => s.retryMove)
  const toggleSelected = useStore((s) => s.toggleSelected)
  const setDetailDealId = useStore((s) => s.setDetailDealId)

  const priority = priorityOf(deal)

  const handleOpenStageMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      event.stopPropagation()
      onOpenStageMenu(deal.id, event.currentTarget)
    },
    [deal.id, onOpenStageMenu],
  )

  const handleRetry = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      event.stopPropagation()
      retryMove(deal.id)
    },
    [retryMove, deal.id],
  )

  const handleToggleSelected = useCallback(() => toggleSelected(deal.id), [toggleSelected, deal.id])

  const handleCheckboxClick = useCallback((event: React.MouseEvent<HTMLInputElement>) => event.stopPropagation(), [])

  const handleOpenDetail = useCallback(() => setDetailDealId(deal.id), [setDetailDealId, deal.id])

  // Company cell: rounded initials avatar + name, with type/segment demoted
  // to a subtitle line instead of two separate chip columns.
  const renderCompanyCell = () => {
    const tone = toneFor(deal.company)
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
        <MuiAvatar
          variant="rounded"
          sx={(t) => ({
            width: 28,
            height: 28,
            fontSize: 11,
            fontWeight: 700,
            borderRadius: '7px',
            flexShrink: 0,
            bgcolor: alpha(t.palette[tone].main, 0.14),
            color: t.palette[tone].dark,
          })}
        >
          {deal.company.slice(0, 2).toUpperCase()}
        </MuiAvatar>
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {deal.company}
          </Box>
          <Box sx={{ fontSize: 11.5, color: 'text.disabled', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {SEGMENT_LABELS[deal.segment]} · {TYPE_LABELS[deal.type]}
          </Box>
        </Box>
      </Stack>
    )
  }

  // Stage column: what's happening (current/target stage, or "Save failed").
  const renderStageCell = () => {
    if (pendingMove) {
      return (
        <span className={styles.pendingStage}>
          <Spinner label="Saving" />
          {STAGE_LABELS[pendingMove.toStage]}
        </span>
      )
    }
    if (failedMove) {
      return (
        <MuiChip
          label="Save failed"
          size="small"
          sx={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)', fontWeight: 700 }}
        />
      )
    }
    return <StageChip stage={deal.stage} />
  }

  // Actions column: the one thing you can currently do — move the deal, or
  // retry a failed save. Nothing to do while a move is in flight.
  const renderActionsCell = () => {
    if (pendingMove) return null
    if (failedMove) {
      return (
        <Tooltip title="Retry">
          <IconButton
            size="small"
            onClick={handleRetry}
            aria-label={`Retry move for ${deal.company}`}
            sx={{ width: 28, height: 28, borderRadius: '6px', color: 'var(--danger)', '&:hover': { bgcolor: 'action.hover' } }}
          >
            <ReplayRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      )
    }
    return (
      <IconButton
        id={stageSelectId(deal.id)}
        size="small"
        onClick={handleOpenStageMenu}
        aria-label={`Move ${deal.company}`}
        aria-haspopup="menu"
        aria-expanded={isStageMenuOpen}
        sx={{
          width: 28,
          height: 28,
          borderRadius: '6px',
          color: isStageMenuOpen ? 'text.primary' : 'text.disabled',
          bgcolor: isStageMenuOpen ? 'action.hover' : undefined,
          '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
        }}
      >
        <MoreHorizRounded fontSize="small" />
      </IconButton>
    )
  }

  return (
    <div
      role="row"
      className={[styles.row, isChanged && styles.changed, isFocused && styles.focused, selected && styles.selected]
        .filter(Boolean)
        .join(' ')}
      style={{ gridTemplateColumns: COLUMN_TEMPLATE, top, height: ROW_HEIGHT, cursor: 'pointer' }}
      aria-selected={selected}
      onClick={handleOpenDetail}
    >
      <div role="gridcell" className={styles.cell}>
        <input
          type="checkbox"
          checked={selected}
          onChange={handleToggleSelected}
          onClick={handleCheckboxClick}
          aria-label={`Select ${deal.company}`}
        />
      </div>
      <div role="gridcell" className={styles.cell}>
        {renderCompanyCell()}
      </div>
      <div role="gridcell" className={styles.cell}>
        {renderStageCell()}
      </div>
      <div role="gridcell" className={`${styles.cell} ${styles.alignCenter}`}>
        <PriorityChip bucket={priority.bucket} />
      </div>
      <div
        role="gridcell"
        className={`${styles.cell} ${styles.alignRight} ${styles.amount}`}
        title={`₹${deal.amount.toLocaleString('en-IN')}`}
      >
        {formatCompactINR(deal.amount)}
      </div>
      <div role="gridcell" className={`${styles.cell} ${styles.alignRight} ${styles.amount}`}>
        {LICENSE_FORMAT.format(deal.licenses)}
      </div>
      <div role="gridcell" className={`${styles.cell} ${styles.alignCenter}`}>
        <Tooltip title={owner?.name ?? ''}>
          <MuiAvatar
            sx={(t) => ({
              ...OWNER_AVATAR_SX,
              bgcolor: owner ? alpha(t.palette[toneFor(owner.id)].main, 0.15) : 'var(--muted)',
              color: owner ? t.palette[toneFor(owner.id)].dark : undefined,
            })}
          >
            {owner?.avatar ?? '?'}
          </MuiAvatar>
        </Tooltip>
      </div>
      <div role="gridcell" className={`${styles.cell} ${styles.muted}`}>
        <Tooltip title={EXACT_DATE_FORMAT.format(new Date(deal.lastActivityAt))}>
          <span>{relativeTime(deal.lastActivityAt)}</span>
        </Tooltip>
      </div>
      <div role="gridcell" className={`${styles.cell} ${styles.alignCenter}`}>
        {renderActionsCell()}
      </div>
    </div>
  )
}

export default Row
