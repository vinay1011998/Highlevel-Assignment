import { CONFIG } from '../api/chaosConfig'
import { stageIndex } from './stages'
import type { Deal, DealPriority } from './types'

const MS_PER_DAY = 1000 * 60 * 60 * 24
// Staleness normalizes against a one-year horizon; older activity saturates at 1.
const STALENESS_HORIZON_DAYS = 365

function clamp01(value: number): number {
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function typeScore(deal: Deal): number {
  return deal.type === 'renewal' ? 1 : 0
}

function amountScore(deal: Deal): number {
  const [min, max] = CONFIG.AMOUNT_RANGE
  if (max <= min) return 0
  return clamp01((deal.amount - min) / (max - min))
}

function segmentScore(deal: Deal): number {
  return deal.segment === 'enterprise' ? 1 : 0
}

function daysSince(iso: string, now: number): number {
  return Math.max(0, (now - new Date(iso).getTime()) / MS_PER_DAY)
}

function stalenessScore(deal: Deal, now: number): number {
  return clamp01(daysSince(deal.lastActivityAt, now) / STALENESS_HORIZON_DAYS)
}

// Global, derived score in [0, 1] — never stored on the deal. Same deal has the
// same score for every viewer; personalization is a filter, not a weight.
export function score(deal: Deal, now: number = Date.now()): number {
  const { type, amount, segment, staleness } = CONFIG.WEIGHTS
  return clamp01(
    type * typeScore(deal) +
      amount * amountScore(deal) +
      segment * segmentScore(deal) +
      staleness * stalenessScore(deal, now),
  )
}

export function bucket(score: number): DealPriority['bucket'] {
  const { P0, P1, P2 } = CONFIG.BUCKETS
  if (score >= P0) return 'P0'
  if (score >= P1) return 'P1'
  if (score >= P2) return 'P2'
  return 'P3'
}

export function priorityOf(deal: Deal, now: number = Date.now()): DealPriority {
  const s = score(deal, now)
  return { score: s, bucket: bucket(s) }
}

// Later stage wins when two deals tie on fine score.
export function compareByPriority(a: Deal, b: Deal, now: number = Date.now()): number {
  const diff = score(b, now) - score(a, now)
  if (diff !== 0) return diff
  return stageIndex(b.stage) - stageIndex(a.stage)
}
