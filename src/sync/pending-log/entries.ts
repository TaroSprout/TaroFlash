import { and, eq, inArray, sql } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import type { SelectedFields } from 'drizzle-orm/sqlite-core'
import { unsentChanges } from '../tables/unsent-changes'
import type { ReplayableWrite } from '../write'

export type UnsentChange = {
  change_id: string
  member_id: string
  write_name: string
  format: number
  args: unknown
}

export type WriteName = Pick<ReplayableWrite, 'name' | 'format'>

export type NewChange = { write: WriteName; args: unknown }

const columns = {
  change_id: unsentChanges.change_id,
  member_id: unsentChanges.member_id,
  write_name: unsentChanges.write_name,
  format: unsentChanges.format,
  args: unsentChanges.args
}

export function readUnsent(
  db: Executor,
  member_id: string,
  limit?: number
): Promise<UnsentChange[]> {
  const belongs_to_member = eq(unsentChanges.member_id, member_id)
  const not_sent = eq(unsentChanges.sent, false)
  const waiting = and(belongs_to_member, not_sent)

  const in_order = typedQueries(db)
    .select(columns)
    .from(unsentChanges)
    .where(waiting)
    .orderBy(unsentChanges.position)

  if (limit === undefined) return in_order.catch(driverError)

  return in_order.limit(limit).catch(driverError)
}

function pendingOf<T extends SelectedFields>(db: Executor, member_id: string, selection: T) {
  const belongs_to_member = eq(unsentChanges.member_id, member_id)

  return typedQueries(db).select(selection).from(unsentChanges).where(belongs_to_member)
}

export function pendingIds(tx: Executor, member_id: string) {
  return pendingOf(tx, member_id, { change_id: unsentChanges.change_id })
}

export function readPending(tx: Executor, member_id: string): Promise<UnsentChange[]> {
  return pendingOf(tx, member_id, columns).orderBy(unsentChanges.position).catch(driverError)
}

export async function markSent(db: Executor, change_ids: readonly string[]): Promise<void> {
  if (change_ids.length === 0) return

  const listed = inArray(unsentChanges.change_id, [...change_ids])

  await typedQueries(db).update(unsentChanges).set({ sent: true }).where(listed).catch(driverError)
}

export async function settlePulled(
  tx: Executor,
  member_id: string,
  change_ids: readonly string[]
): Promise<void> {
  if (change_ids.length === 0) return

  const listed = inArray(unsentChanges.change_id, [...change_ids])
  const owned = eq(unsentChanges.member_id, member_id)
  const settled = and(listed, owned)

  await typedQueries(tx).delete(unsentChanges).where(settled).catch(driverError)
}

export async function appendUnsent(
  tx: Executor,
  member_id: string,
  { write, args }: NewChange
): Promise<string> {
  const change_id = crypto.randomUUID()
  const encoded = JSON.stringify(args)
  const stored = sql`${encoded}`

  await typedQueries(tx)
    .insert(unsentChanges)
    .values({ change_id, member_id, write_name: write.name, format: write.format, args: stored })
    .catch(driverError)

  return change_id
}
