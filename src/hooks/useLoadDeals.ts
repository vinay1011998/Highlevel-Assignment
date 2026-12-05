import { useEffect } from 'react'
import { useStore } from '../store'

// Re-fetches the deal list whenever scope, filters, or sort change.
export function useLoadDeals(): void {
  const loadDeals = useStore((s) => s.loadDeals)
  const scope = useStore((s) => s.scope)
  const currentUserId = useStore((s) => s.currentUserId)
  const stageFilter = useStore((s) => s.stageFilter)
  const typeFilter = useStore((s) => s.typeFilter)
  const segmentFilter = useStore((s) => s.segmentFilter)
  const search = useStore((s) => s.search)
  const sort = useStore((s) => s.sort)

  useEffect(() => {
    loadDeals()
  }, [loadDeals, scope, currentUserId, stageFilter, typeFilter, segmentFilter, search, sort])
}
