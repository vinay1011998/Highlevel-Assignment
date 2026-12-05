import type { Deal, DealType, Level, Salesperson, Segment, Stage } from '../utils/types'
import { CONFIG } from './chaosConfig'
import { chance, createRng, pick, randInt, weightedPick, type Rng } from './rng'

const FIRST_NAMES = [
  'Asha', 'Rohan', 'Priya', 'Vikram', 'Neha', 'Arjun', 'Kavya', 'Dev',
  'Meera', 'Sanjay', 'Tara', 'Karan', 'Isha', 'Aditya', 'Divya', 'Rahul',
  'Pooja', 'Varun', 'Simran', 'Nikhil',
]

const COMPANY_PREFIXES = [
  'Orbit', 'Vertex', 'Nimbus', 'Granite', 'Falcon', 'Cedar', 'Zenith', 'Harbor',
  'Pioneer', 'Lumen', 'Atlas', 'Beacon', 'Catalyst', 'Delta', 'Everest', 'Forge',
]

const COMPANY_SUFFIXES = ['Corp', 'Industries', 'Technologies', 'Solutions', 'Systems', 'Ltd', 'Group']

// Stage distribution shaped so a handful of stages intentionally hold the bulk
// of the pipeline (supports bulk-move testing, e.g. "thousands to Lost").
const STAGE_WEIGHTS: ReadonlyArray<readonly [Stage, number]> = [
  ['new_lead', 9],
  ['contacted', 4],
  ['demo_done', 5],
  ['proposal_sent', 3],
  ['negotiation', 43],
  ['won', 2],
  ['lost', 34],
]

function buildReps(rng: Rng): Salesperson[] {
  const levelSequence: Level[] = [
    ...Array(CONFIG.LEVELS.lead).fill('lead' as const),
    ...Array(CONFIG.LEVELS.senior).fill('senior' as const),
    ...Array(CONFIG.LEVELS.intern).fill('intern' as const),
  ]
  const names = [...FIRST_NAMES]
  return levelSequence.map((level, index) => {
    const nameIndex = randInt(rng, 0, names.length - 1)
    const [name] = names.splice(nameIndex, 1)
    return {
      id: `rep-${index + 1}`,
      name,
      avatar: name.slice(0, 2).toUpperCase(),
      level,
    }
  })
}

function companyName(rng: Rng): string {
  return `${pick(rng, COMPANY_PREFIXES)} ${pick(rng, COMPANY_SUFFIXES)}`
}

// Leads skew toward renewal/enterprise (higher score -> more P0), interns skew
// toward new/smb (lower score -> more P3); seniors fall in between.
function typeAndSegmentFor(level: Level, rng: Rng): { type: DealType; segment: Segment } {
  const renewalChance = level === 'lead' ? 0.7 : level === 'senior' ? 0.45 : 0.2
  const enterpriseChance = level === 'lead' ? 0.7 : level === 'senior' ? 0.45 : 0.2
  return {
    type: chance(rng, renewalChance) ? 'renewal' : 'new',
    segment: chance(rng, enterpriseChance) ? 'enterprise' : 'smb',
  }
}

function amountFor(level: Level, rng: Rng): number {
  const [min, max] = CONFIG.AMOUNT_RANGE
  const span = max - min
  // Skew the sampled position toward the top for leads, bottom for interns.
  const bias = level === 'lead' ? 0.4 : level === 'senior' ? 0 : -0.4
  const position = clamp01(rng() + bias)
  return Math.round(min + position * span)
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function stageFor(rng: Rng): Stage {
  return weightedPick(rng, STAGE_WEIGHTS)
}

function activityTimestampsFor(rng: Rng, now: number): { createdAt: string; lastActivityAt: string } {
  // Skewed toward recent activity with a long tail of stale deals.
  const daysSinceActivity = Math.floor(rng() * rng() * 400)
  const extraAgeDays = randInt(rng, 5, 200)
  const lastActivityAt = new Date(now - daysSinceActivity * 24 * 60 * 60 * 1000)
  const createdAt = new Date(lastActivityAt.getTime() - extraAgeDays * 24 * 60 * 60 * 1000)
  return { createdAt: createdAt.toISOString(), lastActivityAt: lastActivityAt.toISOString() }
}

function buildDeals(reps: Salesperson[], rng: Rng, count: number, now: number): Deal[] {
  const deals: Deal[] = []
  for (let i = 0; i < count; i++) {
    const owner = pick(rng, reps)
    const { type, segment } = typeAndSegmentFor(owner.level, rng)
    const { createdAt, lastActivityAt } = activityTimestampsFor(rng, now)
    deals.push({
      id: `deal-${i + 1}`,
      company: companyName(rng),
      ownerId: owner.id,
      stage: stageFor(rng),
      type,
      segment,
      amount: amountFor(owner.level, rng),
      licenses: randInt(rng, CONFIG.LICENSE_RANGE[0], CONFIG.LICENSE_RANGE[1]),
      lastActivityAt,
      createdAt,
      updatedAt: lastActivityAt,
      version: 1,
    })
  }
  return deals
}

export interface SeedResult {
  reps: Salesperson[]
  deals: Deal[]
}

export function seedDatabase(
  seed: number = 1,
  count: number = CONFIG.DEAL_COUNT,
  now: number = Date.now(),
): SeedResult {
  const rng = createRng(seed)
  const reps = buildReps(rng)
  const deals = buildDeals(reps, rng, count, now)
  return { reps, deals }
}
