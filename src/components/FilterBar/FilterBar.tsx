import BusinessRounded from '@mui/icons-material/BusinessRounded'
import CategoryRounded from '@mui/icons-material/CategoryRounded'
import TimelineRounded from '@mui/icons-material/TimelineRounded'
import Stack from '@mui/material/Stack'
import { SearchField } from '../common'
import { SEGMENT_LABELS as SEGMENT_LABEL, TYPE_LABELS as TYPE_LABEL } from '../../utils/dealFields'
import { STAGE_LABELS, STAGE_ORDER, STAGE_STYLE } from '../../utils/stages'
import type { DealType, Segment, Stage } from '../../utils/types'
import { SEARCH_INPUT_ID, STAGE_FILTER_ALL_ID } from '../../hooks/useKeyboard'
import { useStore } from '../../store'
import FilterDropdown from './FilterDropdown'
import TodayGuidePopover from './TodayGuidePopover'

const TYPE_OPTIONS: Array<{ value: DealType; label: string }> = [
  { value: 'new', label: TYPE_LABEL.new },
  { value: 'renewal', label: TYPE_LABEL.renewal },
]

const SEGMENT_OPTIONS: Array<{ value: Segment; label: string }> = [
  { value: 'enterprise', label: SEGMENT_LABEL.enterprise },
  { value: 'smb', label: SEGMENT_LABEL.smb },
]

const ICON_SX = { fontSize: 16 }

// Data in:   none (reads uiSlice + dealsSlice.counts directly)
// Events out: none (writes filters via store actions)
// The 52px toolbar row — search box + Stage (multi-select) / Type / Segment
// (single-select) dropdown pills. Lives inside DealTable's card now, in the
// same slot the bulk bar cross-fades into when something's selected; the
// active-filter chips are a separate row (see FilterChips), always visible
// regardless of selection state.

function FilterBar() {
  const counts = useStore((s) => s.counts)
  const stageFilter = useStore((s) => s.stageFilter)
  const typeFilter = useStore((s) => s.typeFilter)
  const segmentFilter = useStore((s) => s.segmentFilter)
  const search = useStore((s) => s.search)
  const toggleStageFilter = useStore((s) => s.toggleStageFilter)
  const clearStageFilter = useStore((s) => s.clearStageFilter)
  const setTypeFilter = useStore((s) => s.setTypeFilter)
  const setSegmentFilter = useStore((s) => s.setSegmentFilter)
  const setSearch = useStore((s) => s.setSearch)

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => setSearch(event.target.value)

  const stageOptions = STAGE_ORDER.map((stage) => ({
    value: stage,
    label: STAGE_LABELS[stage],
    count: counts[stage],
    dotColor: STAGE_STYLE[stage].dot,
  }))

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', height: 52, px: 1.75, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'nowrap' }}
    >
      <SearchField
        id={SEARCH_INPUT_ID}
        placeholder="Search company"
        value={search}
        onChange={handleSearchChange}
        sx={{ width: 260 }}
      />

      <FilterDropdown
        label="Stage"
        icon={<TimelineRounded sx={ICON_SX} />}
        triggerId={STAGE_FILTER_ALL_ID}
        options={stageOptions}
        selectedValues={stageFilter}
        onToggle={(value) => toggleStageFilter(value as Stage)}
        onClear={clearStageFilter}
        multiple
        dividerAfterValue="negotiation"
      />

      <FilterDropdown
        label="Type"
        icon={<CategoryRounded sx={ICON_SX} />}
        options={TYPE_OPTIONS}
        selectedValues={typeFilter ? [typeFilter] : []}
        onToggle={(value) => setTypeFilter(value as DealType)}
        onClear={() => setTypeFilter(null)}
      />

      <FilterDropdown
        label="Segment"
        icon={<BusinessRounded sx={ICON_SX} />}
        options={SEGMENT_OPTIONS}
        selectedValues={segmentFilter ? [segmentFilter] : []}
        onToggle={(value) => setSegmentFilter(value as Segment)}
        onClear={() => setSegmentFilter(null)}
      />

      <TodayGuidePopover />
    </Stack>
  )
}

export default FilterBar
