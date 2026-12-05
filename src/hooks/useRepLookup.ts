import { useMemo } from 'react'
import type { Salesperson } from '../utils/types'
import { useStore } from '../store'

// Static rep roster indexed by id, for resolving a deal's ownerId to a name/avatar.
export function useRepLookup(): Map<string, Salesperson> {
  const reps = useStore((s) => s.reps)
  return useMemo(() => new Map(reps.map((rep) => [rep.id, rep])), [reps])
}
