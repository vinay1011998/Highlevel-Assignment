import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded'
import UnfoldMoreRounded from '@mui/icons-material/UnfoldMoreRounded'
import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import Fade from '@mui/material/Fade'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Snackbar from '@mui/material/Snackbar'
import TableSortLabel from '@mui/material/TableSortLabel'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ListSort } from '../../api/fakeApi'
import { formatCompactINR } from '../../utils/currency'
import { sentenceCase, STAGE_LABELS, STAGE_ORDER } from '../../utils/stages'
import type { Stage } from '../../utils/types'
import FilterBar from '../FilterBar/FilterBar'
import FilterChips from '../FilterBar/FilterChips'
import { useKeyboard } from '../../hooks/useKeyboard'
import { useRepLookup } from '../../hooks/useRepLookup'
import { ROW_HEIGHT, useVirtualRows } from '../../hooks/useVirtualRows'
import { useStore } from '../../store'
import { isSelected, selectionCount } from '../../store/selectionSlice'
import BulkBar from './BulkBar'
import styles from './DealTable.module.css'
import { COLUMNS, COLUMN_TEMPLATE } from './columns'
import Row from './Row'
import StageMenu from './StageMenu'

const EMPTY_MESSAGE = 'No deals match the current filters.'
const ERROR_MESSAGE = 'Something went wrong loading deals.'
const INITIAL_LOAD_SKELETON_ROWS = 10
// "Back to top" only appears once you've scrolled a few screens away from it.
const BACK_TO_TOP_SCREENS = 3
const LICENSE_FORMAT = new Intl.NumberFormat('en-IN')
// Toolbar row (FilterBar or BulkBar) cross-fades inside this fixed slot so the
// table never shifts down when a selection starts or clears.
const TOOLBAR_HEIGHT = 52

const COLUMN_SORT_FIELD: Record<(typeof COLUMNS)[number]['key'], ListSort['by'] | undefined> = {
  company: 'company',
  stage: undefined,
  priority: 'score',
  amount: 'amount',
  licenses: 'licenses',
  owner: undefined,
  lastActivity: 'lastActivityAt',
  actions: undefined,
}

// Data in:   none (reads dealsSlice.rows / selectionSlice directly)
// Events out: none — read-only grid; inline stage move + selection live in Row.
// One card: toolbar (FilterBar, replaced by BulkBar while something's
// selected) -> active-filter chips -> sticky header -> virtualized body ->
// sticky footer, all sharing one scroll container so columns stay aligned.
// Only the rows scrolled into view are ever mounted, even at 50k deals.
function DealTable() {
  const rows = useStore((s) => s.rows)
  const total = useStore((s) => s.total)
  const totalAmount = useStore((s) => s.totalAmount)
  const totalLicenses = useStore((s) => s.totalLicenses)
  const counts = useStore((s) => s.counts)
  const status = useStore((s) => s.status)
  const changedCount = useStore((s) => s.changedIds.size)
  const resort = useStore((s) => s.resort)
  const selection = useStore((s) => s.selection)
  const selectAllInFilter = useStore((s) => s.selectAllInFilter)
  const clearSelection = useStore((s) => s.clearSelection)
  const sort = useStore((s) => s.sort)
  const setSort = useStore((s) => s.setSort)
  const moveDeal = useStore((s) => s.moveDeal)
  const repLookup = useRepLookup()

  const [showBackToTop, setShowBackToTop] = useState(false)
  // ONE shared stage menu for the whole table, not one per row (see StageMenu).
  const [stageMenu, setStageMenu] = useState<{ anchorEl: HTMLElement; dealId: string } | null>(null)
  const [undoSnack, setUndoSnack] = useState<{ message: string; dealId: string; fromStage: Stage } | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const headerCheckboxRef = useRef<HTMLInputElement>(null)
  const virtualizer = useVirtualRows(scrollRef, rows.length)
  useKeyboard(virtualizer)

  const hasSelection = selectionCount(selection) > 0
  const allSelected = rows.length > 0 && rows.every((deal) => isSelected(selection, deal))
  // "Select all in filter" is one click — there's no separate "page" tier to
  // escalate from, since rows already holds everything matching the filter.
  const someSelected = selection.kind === 'predicate' || (selection.kind === 'ids' && selection.ids.size > 0)

  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected && !allSelected
  }, [someSelected, allSelected])

  // Re-sorting jumps back to the top row — otherwise the viewport keeps
  // showing whatever used to be at this scroll offset under the new order.
  useEffect(() => {
    virtualizer.scrollToIndex(0)
  }, [sort, virtualizer])

  const handleHeaderCheckboxChange = () => {
    if (someSelected) clearSelection()
    else selectAllInFilter()
  }

  const handleSort = useCallback(
    (by: ListSort['by']) => {
      setSort(by === sort.by ? { by, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { by, dir: 'desc' })
    },
    [sort, setSort],
  )

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setShowBackToTop(el.scrollTop > BACK_TO_TOP_SCREENS * el.clientHeight)
  }, [])

  const handleBackToTop = useCallback(() => virtualizer.scrollToIndex(0), [virtualizer])

  const handleOpenStageMenu = useCallback(
    (dealId: string, anchorEl: HTMLElement) => setStageMenu({ anchorEl, dealId }),
    [],
  )
  const handleCloseStageMenu = useCallback(() => setStageMenu(null), [])

  const handlePickStage = useCallback(
    (stage: Stage) => {
      if (!stageMenu) return
      const deal = rows.find((d) => d.id === stageMenu.dealId)
      if (!deal) return
      const fromStage = deal.stage
      moveDeal(deal.id, stage)
      setUndoSnack({ message: `Moved to ${sentenceCase(STAGE_LABELS[stage])}`, dealId: deal.id, fromStage })
    },
    [stageMenu, rows, moveDeal],
  )

  const handleUndo = useCallback(() => {
    if (!undoSnack) return
    moveDeal(undoSnack.dealId, undoSnack.fromStage)
    setUndoSnack(null)
  }, [undoSnack, moveDeal])

  const handleCloseUndoSnack = useCallback(() => setUndoSnack(null), [])

  const stageMenuDeal = stageMenu ? rows.find((d) => d.id === stageMenu.dealId) : undefined

  const renderHeaderCell = (column: (typeof COLUMNS)[number]) => {
    const sortField = COLUMN_SORT_FIELD[column.key]
    const alignClass = column.align === 'left' ? undefined : styles[column.align === 'center' ? 'alignCenter' : 'alignRight']
    if (column.key === 'actions') {
      return <div key={column.key} role="columnheader" aria-label="Actions" className={alignClass} />
    }
    if (!sortField) {
      return (
        <div key={column.key} role="columnheader" className={alignClass}>
          {column.label}
        </div>
      )
    }
    const isActive = sort.by === sortField
    return (
      <div
        key={column.key}
        role="columnheader"
        className={alignClass}
        aria-sort={isActive ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      >
        <TableSortLabel
          active={isActive}
          direction={isActive ? sort.dir : 'desc'}
          onClick={() => handleSort(sortField)}
          IconComponent={UnfoldMoreRounded}
          sx={{
            fontSize: 'inherit',
            fontWeight: 'inherit',
            color: 'inherit',
            '&.Mui-active': { color: 'text.primary' },
            '& .MuiTableSortLabel-icon': { opacity: 0.4, fontSize: 14 },
            '&.Mui-active .MuiTableSortLabel-icon': { opacity: 1 },
          }}
        >
          {column.label}
        </TableSortLabel>
      </div>
    )
  }

  const renderHeader = () => (
    <div className={styles.header} style={{ gridTemplateColumns: COLUMN_TEMPLATE }} role="row">
      <div role="columnheader">
        <input
          ref={headerCheckboxRef}
          type="checkbox"
          checked={allSelected}
          onChange={handleHeaderCheckboxChange}
          aria-label="Select all matching the current filter"
        />
      </div>
      {COLUMNS.map(renderHeaderCell)}
    </div>
  )

  // Rows stay in their pinned order until the user asks to re-sort — SPEC §9.
  const renderChangedBanner = () => {
    if (changedCount === 0) return null
    return (
      <div className={styles.banner} role="status">
        <span>
          {changedCount} changed — <span className={styles.bannerMuted}>rows kept in place</span>
        </span>
        <MuiButton variant="outlined" size="small" onClick={resort}>
          Re-sort
        </MuiButton>
      </div>
    )
  }

  const renderSkeletonRows = () =>
    Array.from({ length: INITIAL_LOAD_SKELETON_ROWS }, (_, i) => (
      <Skeleton key={i} variant="rectangular" height={ROW_HEIGHT} sx={{ mb: '1px' }} />
    ))

  // Grand total ignores the stage filter itself (same sum the Stage dropdown's
  // rows are computed against), so "X of Y" always reflects the other active
  // filters consistently with the dropdown.
  const renderFooter = () => {
    const range = virtualizer.range
    const viewing = range ? `${range.startIndex + 1}–${Math.min(range.endIndex + 1, rows.length)}` : null
    const grandTotal = STAGE_ORDER.reduce((sum, stage) => sum + counts[stage], 0)

    return (
      <div className={styles.footer}>
        <div className={styles.footerGrid} style={{ gridTemplateColumns: COLUMN_TEMPLATE }}>
          <div />
          <div className={styles.cell}>
            {total.toLocaleString()} of {grandTotal.toLocaleString()} companies
            {viewing ? ` · Viewing ${viewing}` : ''}
          </div>
          <div />
          <div />
          <div className={`${styles.cell} ${styles.alignRight} ${styles.footerTotal}`}>
            {formatCompactINR(totalAmount)}
          </div>
          <div className={`${styles.cell} ${styles.alignRight} ${styles.footerTotal}`}>
            {LICENSE_FORMAT.format(totalLicenses)}
          </div>
          <div />
          <div />
          <div />
        </div>
        {showBackToTop && (
          <MuiButton
            size="small"
            startIcon={<KeyboardArrowUpRounded />}
            onClick={handleBackToTop}
            className={styles.backToTop}
          >
            Back to top
          </MuiButton>
        )}
      </div>
    )
  }

  const renderBody = () => {
    if (status === 'loading' && rows.length === 0) return renderSkeletonRows()
    if (status === 'error') return <p className={styles.message}>{ERROR_MESSAGE}</p>
    if (rows.length === 0) return <p className={styles.message}>{EMPTY_MESSAGE}</p>
    return (
      <div className={styles.scrollSpacer} style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => {
          const deal = rows[item.index]
          return (
            <Row
              key={deal.id}
              deal={deal}
              owner={repLookup.get(deal.ownerId)}
              top={item.start}
              isStageMenuOpen={stageMenu?.dealId === deal.id}
              onOpenStageMenu={handleOpenStageMenu}
            />
          )
        })}
      </div>
    )
  }

  return (
    <Paper
      elevation={0}
      role="grid"
      aria-rowcount={rows.length}
      sx={{
        mx: 2,
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        borderRadius: '12px',
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
      }}
    >
      {renderChangedBanner()}
      <Box sx={{ position: 'relative', height: TOOLBAR_HEIGHT, flexShrink: 0 }}>
        <Fade in={!hasSelection} unmountOnExit>
          <Box sx={{ position: 'absolute', inset: 0 }}>
            <FilterBar />
          </Box>
        </Fade>
        <Fade in={hasSelection} unmountOnExit>
          <Box sx={{ position: 'absolute', inset: 0 }}>
            <BulkBar />
          </Box>
        </Fade>
      </Box>
      <FilterChips />
      <div ref={scrollRef} className={styles.scroll} onScroll={handleScroll}>
        {renderHeader()}
        {renderBody()}
        {rows.length > 0 && renderFooter()}
      </div>
      <StageMenu
        anchorEl={stageMenu?.anchorEl ?? null}
        header="Move to stage"
        currentStage={stageMenuDeal?.stage}
        onPick={handlePickStage}
        onClose={handleCloseStageMenu}
      />
      <Snackbar
        open={undoSnack !== null}
        autoHideDuration={5000}
        onClose={handleCloseUndoSnack}
        message={undoSnack?.message}
        action={
          <MuiButton color="inherit" size="small" onClick={handleUndo}>
            Undo
          </MuiButton>
        }
      />
    </Paper>
  )
}

export default DealTable
