import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual'
import type { RefObject } from 'react'

export const ROW_HEIGHT = 48

// Wraps TanStack Virtual so only the rows in view are ever mounted, no
// matter how large `count` is.
export function useVirtualRows(
  scrollRef: RefObject<HTMLDivElement | null>,
  count: number,
): Virtualizer<HTMLDivElement, Element> {
  return useVirtualizer({
    count,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  })
}
