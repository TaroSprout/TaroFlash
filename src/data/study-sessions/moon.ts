import { and, eq, isNull, sql } from 'drizzle-orm'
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

function lastMovedRun(member_id: string) {
  const round_session = sql`(select ${runs.round_session_id} from ${runs} where ${runs.member_id} = ${member_id})`

  return sql`${studySessions.id} = ${round_session}`
}

function stampMoon(tx: TypedQueries, args: ChooseMoonArgs, member_id: string) {
  const { session_id, moon } = args
  const own_session = ownRow(studySessions, session_id, member_id)
  const not_chosen = isNull(studySessions.chosen_moon)
  const boss_cleared = bossCleared()
  const moved_run = lastMovedRun(member_id)
  const where = and(own_session, not_chosen, boss_cleared, moved_run)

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
