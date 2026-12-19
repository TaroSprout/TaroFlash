import { and, eq, inArray } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { unsentChanges } from './tables/unsent-changes'

export type UnsentChange = {
  change_id: string
  member_id: string
  write_name: string
  format: number
  args: unknown
}

export function readUnsent(
  db: Executor,
  member_id: string,
  limit?: number
): Promise<UnsentChange[]> {
  const columns = {
    change_id: unsentChanges.change_id,
    member_id: unsentChanges.member_id,
    write_name: unsentChanges.write_name,
    format: unsentChanges.format,
    args: unsentChanges.args
  }

  const belongs_to_member = eq(unsentChanges.member_id, member_id)

  const in_order = typedQueries(db)
    .select(columns)
    .from(unsentChanges)
    .where(belongs_to_member)
    .orderBy(unsentChanges.position)

  if (limit === undefined) return in_order.catch(driverError)

  return in_order.limit(limit).catch(driverError)
}

async function deleteUnsent(db: Executor, change_ids: readonly string[], member_id?: string) {
  if (change_ids.length === 0) return

  const listed = inArray(unsentChanges.change_id, [...change_ids])
  const owned = member_id === undefined ? undefined : eq(unsentChanges.member_id, member_id)
  const doomed = and(listed, owned)

  await typedQueries(db).delete(unsentChanges).where(doomed).catch(driverError)
}

export function removeSent(db: Executor, change_ids: readonly string[]): Promise<void> {
  return deleteUnsent(db, change_ids)
}

export function dropUnsent(
  tx: Executor,
  member_id: string,
  change_ids: readonly string[]
): Promise<void> {
  return deleteUnsent(tx, change_ids, member_id)
}
