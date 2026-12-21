import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Executor } from '@/platform/database'

export type TableShape = { name: string; columns: readonly string[]; key: readonly string[] }

type ColumnInfo = { name: string; pk: number }

const ROWID = 'rowid'

const COLUMN_INFO = 'SELECT name, pk FROM pragma_table_info(?) ORDER BY cid'

function keyOf(columns: readonly ColumnInfo[]): readonly string[] {
  const keyed = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk)

  if (keyed.length === 0) return [ROWID]

  return keyed.map((column) => column.name)
}

export async function tableShape(tx: Executor, table: SQLiteTable): Promise<TableShape> {
  const name = getTableName(table)
  const info = await tx.query<ColumnInfo>(COLUMN_INFO, [name])

  if (info.length === 0) throw new Error(`the undo journal found no table named ${name}`)

  const columns = info.map((column) => column.name)
  const key = keyOf(info)

  return { name, columns, key }
}

export async function shapesOf(tx: Executor, tables: readonly SQLiteTable[]) {
  const shapes: TableShape[] = []

  for (const table of tables) {
    const shape = await tableShape(tx, table)

    shapes.push(shape)
  }

  return shapes
}
