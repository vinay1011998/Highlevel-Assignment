import SearchRounded from '@mui/icons-material/SearchRounded'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import type { TextFieldProps } from '@mui/material/TextField'

// Shared search input for the table toolbar: 40px tall, 14px text, 20px
// icon, pill-shaped (999px radius), filled/borderless with a visible focus
// ring. Merges caller `sx` / `slotProps.input` instead of overwriting them.

const HEIGHT = 40
const FONT_SIZE = 14
const ICON_SIZE = 20
const BORDER_RADIUS = '999px'

function SearchField({ slotProps, sx, ...rest }: TextFieldProps) {
  const { input, ...restSlotProps } = slotProps ?? {}
  const { sx: callerInputSx, startAdornment, ...restInputSlotProps } = (input ?? {}) as Record<string, unknown>

  const inputSx = [
    {
      height: HEIGHT,
      borderRadius: BORDER_RADIUS,
      bgcolor: 'action.hover',
      '& fieldset': { border: 0 },
      '&.Mui-focused': { boxShadow: (t: { palette: { primary: { main: string } } }) => `0 0 0 1px ${t.palette.primary.main}` },
    },
    ...(Array.isArray(callerInputSx) ? callerInputSx : callerInputSx ? [callerInputSx] : []),
  ]

  const rootSx = [{ '& input': { fontSize: FONT_SIZE } }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]

  const mergedSlotProps = {
    ...restSlotProps,
    input: {
      startAdornment: startAdornment ?? (
        <InputAdornment position="start">
          <SearchRounded sx={{ fontSize: ICON_SIZE, color: 'text.disabled' }} />
        </InputAdornment>
      ),
      ...restInputSlotProps,
      sx: inputSx,
    },
  } as unknown as TextFieldProps['slotProps']

  return (
    <TextField type="search" size="small" sx={rootSx} slotProps={mergedSlotProps} {...rest} />
  )
}

export default SearchField
