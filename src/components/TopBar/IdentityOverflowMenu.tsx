import CheckRounded from '@mui/icons-material/CheckRounded'
import List from '@mui/material/List'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import MuiAvatar from '@mui/material/Avatar'
import Popover from '@mui/material/Popover'
import { alpha } from '@mui/material/styles'
import { useMemo } from 'react'
import { toneFor } from '../../utils/avatarColor'
import type { Level, Salesperson } from '../../utils/types'

const PAPER_SX = {
  mt: 1,
  width: 300,
  borderRadius: 3,
  overflow: 'hidden',
  border: (t: { palette: { divider: string } }) => `1px solid ${t.palette.divider}`,
  boxShadow: '0 12px 32px rgba(16,24,40,.12), 0 2px 6px rgba(16,24,40,.06)',
}

// Seniority order for grouping, highest first.
const LEVEL_ORDER: Level[] = ['lead', 'senior', 'intern']
const LEVEL_LABEL: Record<Level, string> = { lead: 'Leads', senior: 'Senior', intern: 'Interns' }

// Data in:   anchorEl (null = closed), reps to pick from, currentUserId
// Events out: onPick(id), onClose()
// Grouped overflow popup for reps hidden behind the "+N" avatar. Picking a
// row switches identity immediately and closes.


function IdentityOverflowMenu({
  anchorEl,
  reps,
  currentUserId,
  onPick,
  onClose,
}: {
  anchorEl: HTMLElement | null
  reps: Salesperson[]
  currentUserId: string
  onPick: (id: string) => void
  onClose: () => void
}) {
  const groups = useMemo(
    () =>
      LEVEL_ORDER.map((level) => ({ level, items: reps.filter((rep) => rep.level === level) })).filter(
        (group) => group.items.length > 0,
      ),
    [reps],
  )

  const renderRow = (rep: Salesperson) => {
    const isCurrent = rep.id === currentUserId
    return (
      <ListItemButton
        key={rep.id}
        role="option"
        aria-selected={isCurrent}
        selected={isCurrent}
        onClick={(event) => {
          // Blur before closing: otherwise this element keeps DOM focus while
          // the Popover marks itself aria-hidden mid-exit, which browsers flag.
          event.currentTarget.blur()
          onPick(rep.id)
        }}
        sx={{
          borderRadius: 2,
          py: 1,
          px: 1.25,
          '&.Mui-selected': { bgcolor: 'var(--select)' },
          '&.Mui-selected:hover': { bgcolor: 'var(--select)' },
        }}
      >
        <ListItemAvatar sx={{ minWidth: 42 }}>
          <MuiAvatar
            sx={(t) => ({
              width: 30,
              height: 30,
              fontSize: 12,
              fontWeight: 600,
              bgcolor: alpha(t.palette[toneFor(rep.id)].main, 0.15),
              color: t.palette[toneFor(rep.id)].dark,
            })}
          >
            {rep.avatar}
          </MuiAvatar>
        </ListItemAvatar>
        <ListItemText
          primary={rep.name}
          slotProps={{ primary: { noWrap: true, sx: { fontSize: 13, fontWeight: 500 } } }}
        />
        {isCurrent && <CheckRounded fontSize="small" color="primary" />}
      </ListItemButton>
    )
  }

  const renderRows = () => {
    if (groups.length === 0) return null
    return groups.map(({ level, items }, index) => (
      <li key={level}>
        <ul style={{ padding: 0 }}>
          <ListSubheader
            sx={{
              position: 'static',
              display: 'flex',
              justifyContent: 'space-between',
              lineHeight: '28px',
              px: 1.25,
              mt: index ? 0.5 : 0,
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: 0.4,
              color: 'text.disabled',
              textTransform: 'uppercase',
              bgcolor: 'background.paper',
              borderTop: index ? (t) => `1px solid ${t.palette.divider}` : 'none',
            }}
          >
            <span>{LEVEL_LABEL[level]}</span>
            <span>{items.length}</span>
          </ListSubheader>
          {items.map(renderRow)}
        </ul>
      </li>
    ))
  }

  return (
    <Popover
      open={anchorEl !== null}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: PAPER_SX } }}
    >
      <List
        role="listbox"
        aria-label="Switch identity"
        sx={{
          maxHeight: 340,
          overflowY: 'auto',
          px: 0.5,
          pt: 0.75,
          pb: 0.75,
          '&::-webkit-scrollbar': { width: 6 },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 3 },
        }}
      >
        {renderRows()}
      </List>
    </Popover>
  )
}

export default IdentityOverflowMenu
