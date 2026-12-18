import { eq, inArray } from 'drizzle-orm'
import { driverError, typedQueries, type Database } from '@/platform/database'
import { unsentChanges } from './tables/unsent-changes'

export type UnsentChange = {
  change_id: string
  member_id: string
  write_name: string
  format: number
  args: unknown
}

export function readUnsent(
  db: Database,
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

export async function removeSent(db: Database, change_ids: readonly string[]): Promise<void> {
  if (change_ids.length === 0) return

  const was_sent = inArray(unsentChanges.change_id, [...change_ids])

  await typedQueries(db).delete(unsentChanges).where(was_sent).catch(driverError)
}
