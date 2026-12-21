import type { Executor } from '@/platform/database'
import { literal } from '@/utils/sync/sql-text'

export const TOUCHED_TABLE =
  'CREATE TEMP TABLE IF NOT EXISTS touched_tables (name TEXT PRIMARY KEY) WITHOUT ROWID'

const CLEAR_TOUCHED = 'DELETE FROM temp.touched_tables'

const TAKE_TOUCHED = 'DELETE FROM temp.touched_tables RETURNING name'

export function markTouched(name: string): string {
  const table = literal(name)
  const unmarked = `NOT EXISTS (SELECT 1 FROM temp.touched_tables WHERE name = ${table})`

  return `INSERT INTO temp.touched_tables (name) SELECT ${table} WHERE ${unmarked};`
}

export function clearTouched(tx: Executor): Promise<void> {
  return tx.exec(CLEAR_TOUCHED)
}

export async function takeTouched(tx: Executor): Promise<string[]> {
  const rows = await tx.values(TAKE_TOUCHED)

  return rows.map(([name]) => String(name))
}
