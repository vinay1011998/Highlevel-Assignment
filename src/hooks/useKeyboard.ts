import { useEffect } from 'react'
import type { Virtualizer } from '@tanstack/react-virtual'
import { useStore } from '../store'
import { selectionCount } from '../store/selectionSlice'

// DOM anchors the keymap focuses directly — components that render these
// controls import the same ids/helper so the hook can find them.
export const SEARCH_INPUT_ID = 'deal-search-input'
export const STAGE_FILTER_ALL_ID = 'stage-filter-all'
export const BULK_MOVE_SELECT_ID = 'bulk-move-select'

export function stageSelectId(dealId: string): string {
  return `stage-select-${dealId}`
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
}

// 'm' moves real DOM focus onto the stage-select trigger button (so Tab/Enter
// reach it like any other control) — but the Menu it opens isn't mounted yet
// at that point, so isWithinOverlay can't see it. Without this, the very
// Enter keystroke meant to activate that focused button gets preventDefault'd
// by the global Enter handler below (which opens Deal Detail instead), so the
// button's native "Enter activates the focused button" click never fires.
function isStageMoveTrigger(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.id === BULK_MOVE_SELECT_ID || target.id.startsWith('stage-select-')
}

// The stage-move Menu, confirm Dialogs, and the identity/activity Popovers
// all own their own keyboard handling (arrow-key nav between items, Enter to
// activate, Escape to close). Without this guard, this hook's global grid
// keymap — bound on window, so it still sees these portal-rendered elements'
// keydown events as they bubble — fires right alongside them: Enter picking a
// stage also pops the deal detail dialog, Space on a menu item also toggles
// the row's checkbox, and so on.
function isWithinOverlay(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('[role="menu"], [role="dialog"], [role="listbox"]') !== null
}

function clampIndex(index: number, length: number): number {
  return Math.min(length - 1, Math.max(0, index))
}

// Full keymap (SPEC §12). Called once from DealTable, which owns the
// virtualizer needed to scroll a newly-focused row into view.
export function useKeyboard(virtualizer: Virtualizer<HTMLDivElement, Element>): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isWithinOverlay(event.target)) return

      const state = useStore.getState()

      if (event.key === 'Escape') {
        if (state.isHelpOpen) return state.setHelpOpen(false)
        if (state.detailDealId) return state.setDetailDealId(null)
        if (selectionCount(state.selection) > 0) return state.clearSelection()
        return
      }

      if (event.key === '?') {
        event.preventDefault()
        state.setHelpOpen(!state.isHelpOpen)
        return
      }

      // Everything below would otherwise hijack normal typing in a field, or
      // steal the keystroke a focused stage-move button needs to activate itself.
      if (isTypingTarget(event.target) || isStageMoveTrigger(event.target)) return

      if (event.key === '/') {
        event.preventDefault()
        document.getElementById(SEARCH_INPUT_ID)?.focus()
        return
      }

      if (event.key === 'f') {
        event.preventDefault()
        document.getElementById(STAGE_FILTER_ALL_ID)?.focus()
        return
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        // No separate "page" tier in this app's table (see dealsSlice) — Ctrl/Cmd+A
        // goes straight to select-all-in-filter.
        state.selectAllInFilter()
        return
      }

      const { rows } = state
      if (rows.length === 0) return

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const currentIndex = state.focusedRowId ? rows.findIndex((deal) => deal.id === state.focusedRowId) : -1
        const baseIndex = currentIndex === -1 ? 0 : currentIndex
        const nextIndex =
          currentIndex === -1 ? baseIndex : clampIndex(baseIndex + (event.key === 'ArrowDown' ? 1 : -1), rows.length)
        const nextId = rows[nextIndex].id

        state.setFocusedRowId(nextId)
        virtualizer.scrollToIndex(nextIndex, { align: 'auto' })

        if (event.shiftKey) {
          const anchorId = state.selectionAnchorId ?? rows[baseIndex].id
          if (!state.selectionAnchorId) state.setSelectionAnchorId(anchorId)
          const anchorIndex = rows.findIndex((deal) => deal.id === anchorId)
          const [start, end] = anchorIndex <= nextIndex ? [anchorIndex, nextIndex] : [nextIndex, anchorIndex]
          state.setSelectionIds(new Set(rows.slice(start, end + 1).map((deal) => deal.id)))
        }
        return
      }

      const focusedId = state.focusedRowId
      if (!focusedId || !rows.some((deal) => deal.id === focusedId)) return

      if (event.key === ' ') {
        event.preventDefault()
        state.setSelectionAnchorId(focusedId)
        state.toggleSelected(focusedId)
        return
      }

      if (event.key === 'm') {
        event.preventDefault()
        const targetId = selectionCount(state.selection) > 0 ? BULK_MOVE_SELECT_ID : stageSelectId(focusedId)
        document.getElementById(targetId)?.focus()
        return
      }

      if (event.key === 'r') {
        if (state.failed[focusedId]) {
          event.preventDefault()
          state.retryMove(focusedId)
        }
        return
      }

      if (event.key === 'Enter') {
        event.preventDefault()
        state.setDetailDealId(focusedId)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [virtualizer])
}
