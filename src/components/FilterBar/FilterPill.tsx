import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded'
import MuiButton from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import { alpha } from '@mui/material/styles'
import type { ReactNode } from 'react'

// Data in:   label, leading icon, selected count, open/active state
// Events out: onClick (opens the owning dropdown's menu)
// Pure trigger button — dashed/muted when nothing's selected, tinted primary
// with a count pill once something is. No menu logic lives here.

function FilterPill({
  id,
  menuId,
  icon,
  label,
  count,
  open,
  onClick,
}: {
  id?: string
  menuId: string
  icon: ReactNode
  label: string
  count: number
  open: boolean
  onClick: (event: React.MouseEvent<HTMLElement>) => void
}) {
  const active = count > 0

  return (
    <MuiButton
      id={id}
      variant="text"
      onClick={onClick}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      startIcon={icon}
      endIcon={
        <KeyboardArrowDownRounded
          sx={{
            fontSize: 18,
            transition: 'transform 150ms',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      }
      sx={(t) => ({
        height: 34,
        borderRadius: 999,
        px: 1.5,
        textTransform: 'none',
        fontSize: 13,
        fontWeight: 500,
        gap: 0.5,
        ...(active
          ? {
              bgcolor: alpha(t.palette.primary.main, 0.08),
              border: `1px solid ${alpha(t.palette.primary.main, 0.3)}`,
              color: t.palette.primary.main,
            }
          : {
              border: `1px dashed ${t.palette.divider}`,
              color: t.palette.text.secondary,
            }),
      })}
    >
      {label}
      {active && (
        <Chip
          label={count}
          size="small"
          sx={{ height: 18, minWidth: 18, fontSize: 11, bgcolor: 'primary.main', color: '#fff', ml: 0.75 }}
        />
      )}
    </MuiButton>
  )
}

export default FilterPill
