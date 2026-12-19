import { and, eq, getTableColumns, getTableName, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { newDeviceId } from './ids'
import { defineWrite, newChangeId, type ApplyWrite, type Change, type Write } from './write'

type RowTable = SQLiteTable & {
  id: SQLiteColumn
  member_id: SQLiteColumn
  created_at: SQLiteColumn
  updated_at: SQLiteColumn
}

type RowFields = Record<string, unknown>

type Column<T extends RowTable> = keyof T['$inferInsert'] & string

type ChooseAtCreate = (db: Executor, member_id: string) => Promise<RowFields>

type ParentGuard<T extends RowTable> = { table: RowTable; key: Column<T> }

type Guarded<T extends RowTable> = { table: T; parent: ParentGuard<T> }

export type RowWritesSpec<T extends RowTable> = {
  table: T
  format: number
  names: { create: string; edit: string; delete: string }
  editable: readonly Column<T>[]
  fixed_at_create?: readonly Column<T>[]
  clears: readonly string[]
  atCreate?: ChooseAtCreate
  parent?: ParentGuard<T>
}

export type CreateRowArgs = { id: string; created_at: string; fields: RowFields }

export type EditRowArgs = { id: string; updated_at: string; fields: RowFields }

export type DeleteRowArgs = { id: string }

function pick(fields: RowFields, keys: readonly string[]): RowFields {
  const named = keys.filter((key) => key in fields)
  const entries = named.map((key) => [key, fields[key]])

  return Object.fromEntries(entries)
}

function ownRow(table: RowTable, id: string, member_id: string) {
  const same_id = eq(table.id, id)
  const same_member = eq(table.member_id, member_id)

  return and(same_id, same_member)
}

function reportWhenChanged(rows: readonly unknown[], tables: readonly string[]) {
  return rows.length > 0 ? tables : []
}

function columnValue(column: SQLiteColumn, value: unknown): SQL {
  if (value !== undefined) return sql`${sql.param(value, column)}`
  if (column.default !== undefined) return sql`${sql.param(column.default, column)}`

  return sql`null`
}

function rowAsSelection(table: RowTable, row: RowFields) {
  const by_key = getTableColumns(table)
  const columns = Object.entries(by_key)
  const selected = columns.map(([key, column]) => [key, columnValue(column, row[key])])

  return Object.fromEntries(selected) as Record<string, SQL>
}

function insertPlain<T extends RowTable>(tx: Executor, table: T, row: T['$inferInsert']) {
  return typedQueries(tx)
    .insert(table)
    .values(row)
    .onConflictDoNothing()
    .returning({ id: table.id })
    .catch(driverError)
}

function insertUnderParent<T extends RowTable>(tx: Executor, row: RowFields, guard: Guarded<T>) {
  const { table, parent } = guard
  const queries = typedQueries(tx)
  const same_parent = eq(parent.table.id, row[parent.key])
  const same_member = eq(parent.table.member_id, row.member_id)
  const own_parent = and(same_parent, same_member)
  const selection = rowAsSelection(table, row)

  const guarded = queries.select(selection).from(parent.table).where(own_parent)
  const guarded_sql = guarded.getSQL()

  return queries
    .insert(table)
    .select(guarded_sql)
    .onConflictDoNothing()
    .returning({ id: table.id })
    .catch(driverError)
}

function applyCreate<T extends RowTable>(spec: RowWritesSpec<T>): ApplyWrite<CreateRowArgs> {
  const { table, parent } = spec
  const copied = [...spec.editable, ...(spec.fixed_at_create ?? [])]
  const reported = [getTableName(table)]

  return async (tx, args, member_id) => {
    const { id, created_at } = args
    const fields = pick(args.fields, copied)
    const row = { ...fields, id, member_id, created_at }

    const inserted = parent
      ? await insertUnderParent(tx, row, { table, parent })
      : await insertPlain(tx, table, row as T['$inferInsert'])

    return reportWhenChanged(inserted, reported)
  }
}

function applyEdit<T extends RowTable>(spec: RowWritesSpec<T>): ApplyWrite<EditRowArgs> {
  const { table } = spec
  const reported = [getTableName(table)]

  return async (tx, args, member_id) => {
    const fields = pick(args.fields, spec.editable)
    const changes = { ...fields, updated_at: args.updated_at } as T['$inferInsert']
    const where = ownRow(table, args.id, member_id)

    const updated = await typedQueries(tx)
      .update(table)
      .set(changes)
      .where(where)
      .returning({ id: table.id })
      .catch(driverError)

    return reportWhenChanged(updated, reported)
  }
}

function applyDelete<T extends RowTable>(spec: RowWritesSpec<T>): ApplyWrite<DeleteRowArgs> {
  const { table, clears } = spec

  return async (tx, args, member_id) => {
    const where = ownRow(table, args.id, member_id)

    const deleted = await typedQueries(tx)
      .delete(table)
      .where(where)
      .returning({ id: table.id })
      .catch(driverError)

    return reportWhenChanged(deleted, clears)
  }
}

function createChangeWith(atCreate: ChooseAtCreate | undefined) {
  return async (db: Executor, member_id: string, fields: RowFields) => {
    const now = new Date()
    const chosen = await atCreate?.(db, member_id)
    const minted_at = now.getTime()
    const id = newDeviceId(minted_at)
    const created_at = now.toISOString()
    const args: CreateRowArgs = { id, created_at, fields: { ...fields, ...chosen } }

    return { change_id: newChangeId(), member_id, args }
  }
}

function editChange(member_id: string, id: string, fields: RowFields): Change<EditRowArgs> {
  const updated_at = new Date().toISOString()

  return { change_id: newChangeId(), member_id, args: { id, updated_at, fields } }
}

function deleteChange(member_id: string, id: string): Change<DeleteRowArgs> {
  return { change_id: newChangeId(), member_id, args: { id } }
}

function replayable<Args>(write: Write<Args>) {
  return write as Write<unknown>
}

export function defineRowWrites<T extends RowTable>(spec: RowWritesSpec<T>) {
  const { names, format } = spec
  const apply_create = applyCreate(spec)
  const apply_edit = applyEdit(spec)
  const apply_delete = applyDelete(spec)

  const create = defineWrite(names.create, format, apply_create)
  const edit = defineWrite(names.edit, format, apply_edit)
  const remove = defineWrite(names.delete, format, apply_delete)
  const all: readonly Write<unknown>[] = [replayable(create), replayable(edit), replayable(remove)]
  const createChange = createChangeWith(spec.atCreate)

  return { create, edit, delete: remove, all, createChange, editChange, deleteChange }
}
