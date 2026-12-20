import { max, type SQL } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, type TypedQueries } from '@/platform/database'

type RankSource<C extends SQLiteColumn> = { table: SQLiteTable; column: C; where: SQL | undefined }

export async function topRank<C extends SQLiteColumn>(db: TypedQueries, source: RankSource<C>) {
  const { table, column, where } = source
  const top_rank = max(column)

  const [row] = await db.select({ top: top_rank }).from(table).where(where).catch(driverError)

  return row?.top ?? null
}
