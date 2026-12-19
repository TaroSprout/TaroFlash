import { and, eq, getTableColumns, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries, type Executor } from '@/platform/database'

type OwnedTable = SQLiteTable & { id: SQLiteColumn; member_id: SQLiteColumn }

type IdTable = SQLiteTable & { id: SQLiteColumn }

type RowFields = Record<string, unknown>

export type OwnedParent = { table: OwnedTable; key: string }

export type RowUnderParent<T extends SQLiteTable = SQLiteTable> = {
  table: T
  row: RowFields
  parent: OwnedParent
}

function columnValue(column: SQLiteColumn, value: unknown): SQL {
  if (value !== undefined) return sql`${sql.param(value, column)}`
  if (column.default !== undefined) return sql`${sql.param(column.default, column)}`

  return sql`null`
}

function rowAsSelection(table: SQLiteTable, row: RowFields) {
  const by_key = getTableColumns(table)
  const columns = Object.entries(by_key)
  const selected = columns.map(([key, column]) => [key, columnValue(column, row[key])])

  return Object.fromEntries(selected) as Record<string, SQL>
}

export function selectUnderParent(tx: Executor, insert: RowUnderParent) {
  const { table, row, parent } = insert
  const same_parent = eq(parent.table.id, row[parent.key])
  const same_member = eq(parent.table.member_id, row.member_id)
  const own_parent = and(same_parent, same_member)
  const selection = rowAsSelection(table, row)

  const guarded = typedQueries(tx).select(selection).from(parent.table).where(own_parent)

  return guarded.getSQL()
}

export function insertUnderParent(tx: Executor, insert: RowUnderParent<IdTable>) {
  const { table } = insert
  const guarded = selectUnderParent(tx, insert)

  return typedQueries(tx)
    .insert(table)
    .select(guarded)
    .onConflictDoNothing()
    .returning({ id: table.id })
    .catch(driverError)
}
