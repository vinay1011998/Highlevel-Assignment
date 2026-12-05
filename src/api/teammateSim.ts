import { STAGE_ORDER } from '../utils/stages'
import type { Salesperson } from '../utils/types'
import { CONFIG } from './chaosConfig'
import type { FakeApi } from './fakeApi'
import { chance, createRng, pick, randInt, type Rng } from './rng'

export interface TeammateSimDeps {
  rng?: Rng
  intervalMs?: number
}

const BULK_SIZE_RANGE = [5, 50] as const
const AMOUNT_DELTA_RANGE = [-50_000, 50_000] as const

function otherStages(current: string): typeof STAGE_ORDER {
  return STAGE_ORDER.filter((stage) => stage !== current)
}

// One simulated tick: usually a single stage/amount change on a random deal,
// occasionally a bulk move — mirroring SPEC §6's teammate simulator.
function tick(api: FakeApi, reps: Salesperson[], rng: Rng): void {
  if (chance(rng, CONFIG.TEAMMATE_BULK_CHANCE)) {
    const targets = api.sampleDeals(randInt(rng, ...BULK_SIZE_RANGE), rng)
    if (targets.length === 0) return
    const toStage = pick(rng, STAGE_ORDER)
    const actor = pick(rng, reps)
    api.teammateBulkMove(targets.map((deal) => deal.id), toStage, actor.id)
    return
  }

  const [target] = api.sampleDeals(1, rng)
  if (!target) return

  if (chance(rng, 0.5)) {
    const toStage = pick(rng, otherStages(target.stage))
    api.teammateUpdate(target.id, { stage: toStage }, target.ownerId)
  } else {
    const [min, max] = CONFIG.AMOUNT_RANGE
    const delta = randInt(rng, ...AMOUNT_DELTA_RANGE)
    const amount = Math.min(max, Math.max(min, target.amount + delta))
    api.teammateUpdate(target.id, { amount }, target.ownerId)
  }
}

// Starts the interval-driven teammate simulator; returns a stop function.
// Uses a self-rescheduling timeout (not setInterval) so a live change to
// CONFIG.TEAMMATE_INTERVAL_MS from the Chaos Panel takes effect on the next
// tick, without needing to stop/restart the simulator.
export function startTeammateSim(api: FakeApi, reps: Salesperson[], deps: TeammateSimDeps = {}): () => void {
  const rng = deps.rng ?? createRng(Date.now())
  let timer: ReturnType<typeof setTimeout>
  let stopped = false

  function scheduleNext() {
    const intervalMs = deps.intervalMs ?? CONFIG.TEAMMATE_INTERVAL_MS
    timer = setTimeout(() => {
      if (stopped) return
      tick(api, reps, rng)
      scheduleNext()
    }, intervalMs)
  }

  scheduleNext()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
