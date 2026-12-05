import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import Link from '@mui/material/Link'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useId, useState, type ReactNode } from 'react'
import { sentenceCase } from '../../utils/stages'
import FilterPill from './FilterPill'

export interface FilterOption {
  value: string
  label: string
  count?: number
  dotColor?: string
}

const PAPER_SX = {
  mt: 0.75,
  width: 240,
  p: 0.5,
  borderRadius: '12px',
  border: (t: { palette: { divider: string } }) => `1px solid ${t.palette.divider}`,
  boxShadow: '0 12px 32px rgba(16,24,40,.12)',
}

// Data in:    label, icon, options, currently selected values, which value
//             (if any) gets a divider after it
// Events out: onToggle(value), onClear()
// A FilterPill that opens a Menu — single-select (pick replaces and closes)
// or multi-select (checkboxes, stays open) depending on `multiple`.

function FilterDropdown({
  label,
  icon,
  triggerId,
  options,
  selectedValues,
  onToggle,
  onClear,
  multiple = false,
  dividerAfterValue,
}: {
  label: string
  icon: ReactNode
  triggerId?: string
  options: FilterOption[]
  selectedValues: string[]
  onToggle: (value: string) => void
  onClear: () => void
  multiple?: boolean
  dividerAfterValue?: string
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const menuId = useId()

  const handleClose = () => setAnchorEl(null)
  const handlePick = (value: string) => {
    onToggle(value)
    if (!multiple) handleClose()
  }
  const handleClear = () => {
    onClear()
    if (!multiple) handleClose()
  }

  return (
    <>
      <FilterPill
        id={triggerId}
        menuId={menuId}
        icon={icon}
        label={label}
        count={selectedValues.length}
        open={anchorEl !== null}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      />

      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={anchorEl !== null}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: PAPER_SX }, list: { sx: { py: 0 } } }}
      >
        {options.map((option) => {
          const isSelected = selectedValues.includes(option.value)
          return (
            <Box key={option.value}>
              <MenuItem
                dense
                selected={!multiple && isSelected}
                onClick={() => handlePick(option.value)}
                sx={{ borderRadius: '8px', py: 0.75, gap: 1.25 }}
              >
                {multiple && <Checkbox checked={isSelected} size="small" disableRipple sx={{ p: 0 }} />}
                {option.dotColor && (
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: option.dotColor, flexShrink: 0 }} />
                )}
                <Box component="span" sx={{ fontSize: 13.5 }}>
                  {sentenceCase(option.label)}
                </Box>
                {option.count !== undefined && (
                  <Box
                    component="span"
                    sx={{ ml: 'auto', fontSize: 12, color: 'text.disabled', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {option.count.toLocaleString()}
                  </Box>
                )}
              </MenuItem>
              {dividerAfterValue === option.value && <Divider sx={{ my: 0.5 }} />}
            </Box>
          )
        })}

        <Box
          sx={{
            borderTop: (t) => `1px solid ${t.palette.divider}`,
            px: 1.25,
            py: 1,
          }}
        >
          <Link component="button" variant="caption" underline="hover" disabled={selectedValues.length === 0} onClick={handleClear}>
            Clear
          </Link>
        </Box>
      </Menu>
    </>
  )
}

export default FilterDropdown
