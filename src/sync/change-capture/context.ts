import type { Executor } from '@/platform/database'

export const CONTEXT_TABLE = 'CREATE TEMP TABLE IF NOT EXISTS undo_context (change_id TEXT)'

export const CONTEXT_ROW =
  'INSERT INTO temp.undo_context (change_id) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM temp.undo_context)'

const SET_CONTEXT = 'UPDATE temp.undo_context SET change_id = ?'

export async function journaled<T>(tx: Executor, change_id: string, run: () => Promise<T>) {
  await tx.exec(SET_CONTEXT, [change_id])

  const result = await run()

  await tx.exec(SET_CONTEXT, [null])

  return result
}
