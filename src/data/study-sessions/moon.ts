import { and, eq, gt, isNull, notExists, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { AwardableMoonKey } from '@shared/moons'
import { BOSS_EVERY } from '@shared/run-climb'
import { driverError, type TypedQueries } from '@/platform/database'
import { defineWrite, ownRow, type WriteContext } from '@/sync'
import { runs } from '../runs'
import { studySessions } from './table'

export type ChooseMoonInput = { session_id: string; moon: AwardableMoonKey }

export type ChooseMoonArgs = ChooseMoonInput & { chosen_at: string }

function buildChoose({ now }: WriteContext, input: ChooseMoonInput): ChooseMoonArgs {
  const chosen_at = now.toISOString()

  return { session_id: input.session_id, moon: input.moon, chosen_at }
}

function bossCleared() {
  const cleared = eq(studySessions.round_cleared, true)
  const on_boss = sql`${studySessions.round_stage} % ${BOSS_EVERY} = 0`

  return and(cleared, on_boss)
}

function runAtNextStage(member_id: string) {
  const run_stage = sql`(select ${runs.stage} from ${runs} where ${runs.member_id} = ${member_id})`

  return sql`${run_stage} = ${studySessions.round_stage} + 1`
}

function noLaterRound(tx: TypedQueries, member_id: string) {
  const later = alias(studySessions, 'later')
  const same_member = eq(later.member_id, member_id)
  const recorded_after = gt(later.round_recorded_at, studySessions.round_recorded_at)
  const where = and(same_member, recorded_after)
  const later_rounds = tx.select({ id: later.id }).from(later).where(where)

  return notExists(later_rounds)
}

function stampMoon(tx: TypedQueries, args: ChooseMoonArgs, member_id: string) {
  const { session_id, moon } = args
  const own_session = ownRow(studySessions, session_id, member_id)
  const not_chosen = isNull(studySessions.chosen_moon)
  const boss_cleared = bossCleared()
  const run_waiting = runAtNextStage(member_id)
  const latest_round = noLaterRound(tx, member_id)
  const where = and(own_session, not_chosen, boss_cleared, run_waiting, latest_round)

  return tx
    .update(studySessions)
    .set({ chosen_moon: moon })
    .where(where)
    .returning({ id: studySessions.id })
    .catch(driverError)
}

function appendMoon(tx: TypedQueries, args: ChooseMoonArgs, member_id: string) {
  const { moon, chosen_at } = args
  const moons = sql`json_insert(${runs.moons}, '$[#]', ${moon})`
  const same_member = eq(runs.member_id, member_id)

  return tx.update(runs).set({ moons, updated_at: chosen_at }).where(same_member).catch(driverError)
}

async function applyChoose(tx: TypedQueries, args: ChooseMoonArgs, member_id: string) {
  const stamped = await stampMoon(tx, args, member_id)

  if (stamped.length === 0) return

  await appendMoon(tx, args, member_id)
}

export const chooseMoonWrite = defineWrite({
  name: 'choose_moon',
  format: 1,
  build: buildChoose,
  apply: applyChoose
})
