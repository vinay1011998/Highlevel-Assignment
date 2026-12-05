// Composition root for the fake "server" — seeds once at app start and
// exposes a single shared api instance + the static rep roster.
import { CONFIG } from './chaosConfig'
import { createFakeApi } from './fakeApi'
import { seedDatabase } from './seed'

const SEED = 1

const seedResult = seedDatabase(SEED, CONFIG.DEAL_COUNT)

export const api = createFakeApi(seedResult)
export const reps = seedResult.reps
export { DealMoveRejectedError, DealNotFoundError } from './fakeApi'
