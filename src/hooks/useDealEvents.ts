import { useEffect } from 'react'
import { api, reps } from '../api'
import { startTeammateSim } from '../api/teammateSim'
import { useStore } from '../store'

// Starts the background teammate simulator and routes its events into
// activitySlice (Team Updates) + dealsSlice (highlight/re-sort banner).
// Skips events the current user caused themselves — those already flow
// through dealsSlice.moveDeal's own My Actions bookkeeping.
export function useDealEvents(): void {
  const recordTeamUpdate = useStore((s) => s.recordTeamUpdate)
  const applyTeammateEvent = useStore((s) => s.applyTeammateEvent)

  useEffect(() => {
    const stopSim = startTeammateSim(api, reps)
    const unsubscribe = api.subscribe((event) => {
      if (event.actorId === useStore.getState().currentUserId) return
      recordTeamUpdate(event)
      applyTeammateEvent(event)
    })

    return () => {
      stopSim()
      unsubscribe()
    }
  }, [recordTeamUpdate, applyTeammateEvent])
}
