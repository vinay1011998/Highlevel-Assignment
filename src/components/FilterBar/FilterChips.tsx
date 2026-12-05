import CloseRounded from '@mui/icons-material/CloseRounded'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { SEGMENT_LABELS as SEGMENT_LABEL, TYPE_LABELS as TYPE_LABEL } from '../../utils/dealFields'
import { STAGE_LABELS } from '../../utils/stages'
import { useStore } from '../../store'

interface ActiveChipGroup {
  key: string
  name: string
  values: string[]
  onDelete: () => void
}

// Caps a grouped chip's value list at 2, showing "First +N" beyond that.
function formatValues(values: string[]): string {
  if (values.length <= 2) return values.join(', ')
  return `${values[0]} +${values.length - 1}`
}

// Data in:   none (reads uiSlice directly)
// Events out: none (writes filters via store actions)
// One grouped chip per active filter (Stage/Type/Segment), each removable,
// plus "Clear all". Split out from FilterBar so it can render independently
// of whichever row (filter toolbar or bulk bar) currently occupies the
// 52px slot above it.

function FilterChips() {
  const stageFilter = useStore((s) => s.stageFilter)
  const typeFilter = useStore((s) => s.typeFilter)
  const segmentFilter = useStore((s) => s.segmentFilter)
  const clearStageFilter = useStore((s) => s.clearStageFilter)
  const setTypeFilter = useStore((s) => s.setTypeFilter)
  const setSegmentFilter = useStore((s) => s.setSegmentFilter)

  const handleClearAll = () => {
    clearStageFilter()
    setTypeFilter(null)
    setSegmentFilter(null)
  }

  const activeGroups: ActiveChipGroup[] = [
    ...(stageFilter.length > 0
      ? [
          {
            key: 'stage',
            name: 'Stage',
            values: stageFilter.map((stage) => STAGE_LABELS[stage]),
            onDelete: clearStageFilter,
          },
        ]
      : []),
    ...(typeFilter
      ? [{ key: 'type', name: 'Type', values: [TYPE_LABEL[typeFilter]], onDelete: () => setTypeFilter(null) }]
      : []),
    ...(segmentFilter
      ? [{ key: 'segment', name: 'Segment', values: [SEGMENT_LABEL[segmentFilter]], onDelete: () => setSegmentFilter(null) }]
      : []),
  ]

  if (activeGroups.length === 0) return null

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', px: 1.75, pt: '8px', pb: '12px' }}>
      {activeGroups.map((group) => (
        <Chip
          key={group.key}
          label={
            <>
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {group.name}:{' '}
              </Box>
              <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>
                {formatValues(group.values)}
              </Box>
            </>
          }
          size="small"
          onDelete={group.onDelete}
          deleteIcon={<CloseRounded aria-label={`Remove ${group.name} filter`} sx={{ fontSize: 14 }} />}
          sx={{ height: 26, borderRadius: 999, bgcolor: 'action.hover', border: 'none' }}
        />
      ))}
      <Link component="button" variant="caption" underline="hover" sx={{ fontSize: 12 }} onClick={handleClearAll}>
        Clear all
      </Link>
    </Stack>
  )
}

export default FilterChips
