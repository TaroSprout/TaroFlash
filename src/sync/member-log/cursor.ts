import { eq } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { syncCursors } from '../tables/sync-cursors'

export async function readCursor(db: Executor, member_id: string): Promise<number> {
  const belongs_to_member = eq(syncCursors.member_id, member_id)

  const rows = await typedQueries(db)
    .select({ last_seq: syncCursors.last_seq })
    .from(syncCursors)
    .where(belongs_to_member)
    .catch(driverError)

  return rows[0]?.last_seq ?? 0
}

export function writeCursor(tx: Executor, member_id: string, last_seq: number) {
  return typedQueries(tx)
    .insert(syncCursors)
    .values({ member_id, last_seq })
    .onConflictDoUpdate({ target: syncCursors.member_id, set: { last_seq } })
    .catch(driverError)
}
