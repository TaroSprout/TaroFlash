import { and, eq, isNull, sql } from 'drizzle-orm'
import { driverError, type TypedQueries } from '@/platform/database'
import { defineWrite, newDeviceId, type WriteContext } from '@/sync'
import { climbAfter, runs } from '../runs'
import { studySessions } from './table'

export type StartSessionInput = Record<string, never>

export type StartSessionArgs = { id: string; created_at: string }

export type CloseSessionInput = { session_id: string }

export type CloseSessionArgs = CloseSessionInput & { closed_at: string }

export type RecordRoundInput = {
  session_id: string
  target: number
  score: number
  cleared: boolean
}

export type RecordRoundArgs = RecordRoundInput & { recorded_at: string }

function ownSession(session_id: string, member_id: string) {
  const same_session = eq(studySessions.id, session_id)
  const same_member = eq(studySessions.member_id, member_id)

  return and(same_session, same_member)
}

function buildStart({ now }: WriteContext, _input: StartSessionInput): StartSessionArgs {
  const minted_at = now.getTime()
  const id = newDeviceId(minted_at)
  const created_at = now.toISOString()

  return { id, created_at }
}

async function applyStart(tx: TypedQueries, args: StartSessionArgs, member_id: string) {
  const row = { ...args, member_id }

  await tx.insert(studySessions).values(row).onConflictDoNothing().catch(driverError)
}

function buildClose({ now }: WriteContext, input: CloseSessionInput): CloseSessionArgs {
  const closed_at = now.toISOString()

  return { session_id: input.session_id, closed_at }
}

async function applyClose(tx: TypedQueries, args: CloseSessionArgs, member_id: string) {
  const { session_id, closed_at } = args
  const own_session = ownSession(session_id, member_id)
  const still_open = isNull(studySessions.closed_at)
  const where = and(own_session, still_open)

  await tx.update(studySessions).set({ closed_at }).where(where).catch(driverError)
}

function buildRecord({ now }: WriteContext, input: RecordRoundInput): RecordRoundArgs {
  const recorded_at = now.toISOString()
  const { session_id, target, score, cleared } = input

  return { session_id, target, score, cleared, recorded_at }
}

function stampRound(tx: TypedQueries, args: RecordRoundArgs, member_id: string) {
  const { session_id, target, score, cleared, recorded_at } = args
  const own_session = ownSession(session_id, member_id)
  const not_recorded = isNull(studySessions.round_recorded_at)
  const where = and(own_session, not_recorded)
  const run_stage = sql`(select ${runs.stage} from ${runs} where ${runs.member_id} = ${member_id})`
  const round_stage = sql`coalesce(${run_stage}, 1)`

  return tx
    .update(studySessions)
    .set({
      round_target: target,
      round_score: score,
      round_cleared: cleared,
      round_recorded_at: recorded_at,
      round_stage
    })
    .where(where)
    .returning({ id: studySessions.id })
    .catch(driverError)
}

function insertRunIfMissing(tx: TypedQueries, member_id: string, recorded_at: string) {
  const row = { member_id, updated_at: recorded_at }

  return tx.insert(runs).values(row).onConflictDoNothing().catch(driverError)
}

async function readClimb(tx: TypedQueries, member_id: string) {
  const same_member = eq(runs.member_id, member_id)

  const [climb] = await tx
    .select({ stage: runs.stage, tier: runs.tier, moons: runs.moons })
    .from(runs)
    .where(same_member)
    .catch(driverError)

  return climb
}

async function climbRun(tx: TypedQueries, args: RecordRoundArgs, member_id: string) {
  const { recorded_at } = args

  await insertRunIfMissing(tx, member_id, recorded_at)

  const current = await readClimb(tx, member_id)
  const climb = climbAfter(current, args)
  const same_member = eq(runs.member_id, member_id)

  await tx
    .update(runs)
    .set({ ...climb, updated_at: recorded_at })
    .where(same_member)
    .catch(driverError)
}

async function applyRecord(tx: TypedQueries, args: RecordRoundArgs, member_id: string) {
  const stamped = await stampRound(tx, args, member_id)

  if (stamped.length === 0) return

  await climbRun(tx, args, member_id)
}

export const startSessionWrite = defineWrite({
  name: 'start_session',
  format: 1,
  build: buildStart,
  apply: applyStart,
  respond: ({ id }: StartSessionArgs) => ({ session_id: id })
})

export const closeSessionWrite = defineWrite({
  name: 'close_session',
  format: 1,
  build: buildClose,
  apply: applyClose
})

export const recordRoundWrite = defineWrite({
  name: 'record_round',
  format: 1,
  build: buildRecord,
  apply: applyRecord
})
