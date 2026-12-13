import type { Run, RunClimb } from '@type/study-session'

export const FRESH_RUN: Run = { stage: 1, tier: 0, moons: [], rounds: [] }

export const FRESH_CLIMB: RunClimb = { stage: FRESH_RUN.stage, rounds: FRESH_RUN.rounds }
