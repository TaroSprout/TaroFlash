import { desc, getTableName, inArray, sql, type SQLWrapper } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { unsentUndo } from '../tables/unsent-undo'

export type JournaledOp = 'insert' | 'update' | 'delete'

export type JournalRow = { table_name: string; op: JournaledOp; key: string; row: string | null }

export const JOURNAL_TABLE = getTableName(unsentUndo)

export function readJournal(tx: Executor, pending: SQLWrapper): Promise<JournalRow[]> {
  const columns = {
    table_name: unsentUndo.table_name,
    op: sql<JournaledOp>`${unsentUndo.op}`,
    key: sql<string>`${unsentUndo.key}`,
    row: sql<string | null>`${unsentUndo.row}`
  }

  const of_pending = inArray(unsentUndo.change_id, pending)
  const newest_first = desc(unsentUndo.position)

  return typedQueries(tx)
    .select(columns)
    .from(unsentUndo)
    .where(of_pending)
    .orderBy(newest_first)
    .catch(driverError)
}

export function clearJournal(tx: Executor, pending: SQLWrapper) {
  const of_pending = inArray(unsentUndo.change_id, pending)

  return typedQueries(tx).delete(unsentUndo).where(of_pending).catch(driverError)
}
