// Single source of tunables — imported everywhere, never duplicated.
export const CONFIG = {
  DEAL_COUNT: 50_000, //Total deals to be loaded
  LATENCY_MS: [300, 1500] as [number, number], //latency for apis
  FAILURE_RATE: 0.1, //failure rate
  TEAMMATE_INTERVAL_MS: 4000, //interval in which teammates data changes
  TEAMMATE_BULK_CHANCE: 0.05, //probability of team mate choosing a bulk update
  REPS: 20, //employess
  LEVELS: { lead: 3, senior: 7, intern: 10 },// classification of employess
  AMOUNT_RANGE: [50_000, 10_000_000] as [number, number], //amount of deals range
  LICENSE_RANGE: [5, 500] as [number, number], //license range
  WEIGHTS: { type: 0.4, amount: 0.25, segment: 0.2, staleness: 0.15 },  //weights deciding the ticket priority
  BUCKETS: { P0: 0.75, P1: 0.5, P2: 0.25 }, //priority by default <0.25 its p3
  BULK_CHUNK_SIZE: 500, //Bulk upload chunk size
}
