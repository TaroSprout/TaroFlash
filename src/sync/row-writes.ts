import { and, eq, getTableName } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { newDeviceId } from './ids'
import { insertUnderParent, type OwnedParent } from './under-parent'
import { defineWrite, type ApplyWrite, type WriteContext } from './write'

type RowTable = SQLiteTable & {
  id: SQLiteColumn
  member_id: SQLiteColumn
  created_at: SQLiteColumn
  updated_at: SQLiteColumn
}

type RowFields = Record<string, unknown>

type Column<T extends RowTable> = keyof T['$inferInsert'] & string

type ChooseAtCreate<Input> = (tx: Executor, member_id: string, input: Input) => Promise<RowFields>

type ParentGuard<T extends RowTable> = OwnedParent & { key: Column<T> }

export type RowWritesSpec<T extends RowTable, CreateInput extends RowFields = RowFields> = {
  table: T
  format: number
  names: { create: string; edit: string; delete: string }
  editable: readonly Column<T>[]
  fixed_at_create?: readonly Column<T>[]
  clears: readonly string[]
  atCreate?: ChooseAtCreate<CreateInput>
  parent?: ParentGuard<T>
}

export type CreateRowArgs = { id: string; created_at: string; fields: RowFields }

export type EditRowArgs = { id: string; updated_at: string; fields: RowFields }

export type DeleteRowArgs = { id: string }

export type EditRowInput = { id: string; fields: RowFields }

export type DeleteRowInput = { id: string }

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

function insertPlain<T extends RowTable>(tx: Executor, table: T, row: T['$inferInsert']) {
  return typedQueries(tx)
    .insert(table)
    .values(row)
    .onConflictDoNothing()
    .returning({ id: table.id })
    .catch(driverError)
}

function applyCreate<T extends RowTable, CreateInput extends RowFields>(
  spec: RowWritesSpec<T, CreateInput>
): ApplyWrite<CreateRowArgs> {
  const { table, parent } = spec
  const copied = [...spec.editable, ...(spec.fixed_at_create ?? [])]
  const reported = [getTableName(table)]

  return async (tx, args, member_id) => {
    const { id, created_at } = args
    const fields = pick(args.fields, copied)
    const row = { ...fields, id, member_id, created_at }

    const inserted = parent
      ? await insertUnderParent(tx, { table, row, parent })
      : await insertPlain(tx, table, row as T['$inferInsert'])

    return reportWhenChanged(inserted, reported)
  }
}

function applyEdit<T extends RowTable, CreateInput extends RowFields>(
  spec: RowWritesSpec<T, CreateInput>
): ApplyWrite<EditRowArgs> {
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

function applyDelete<T extends RowTable, CreateInput extends RowFields>(
  spec: RowWritesSpec<T, CreateInput>
): ApplyWrite<DeleteRowArgs> {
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

function buildCreate<T extends RowTable, CreateInput extends RowFields>(
  spec: RowWritesSpec<T, CreateInput>
) {
  const copied = [...spec.editable, ...(spec.fixed_at_create ?? [])]

  return async (ctx: WriteContext, input: CreateInput): Promise<CreateRowArgs> => {
    const { tx, member_id, now } = ctx
    const chosen = await spec.atCreate?.(tx, member_id, input)
    const minted_at = now.getTime()
    const id = newDeviceId(minted_at)
    const created_at = now.toISOString()
    const fields = pick({ ...input, ...chosen }, copied)

    return { id, created_at, fields }
  }
}

function buildEdit(editable: readonly string[]) {
  return ({ now }: WriteContext, input: EditRowInput): EditRowArgs => {
    const updated_at = now.toISOString()
    const fields = pick(input.fields, editable)

    return { id: input.id, updated_at, fields }
  }
}

function buildDelete(_ctx: WriteContext, input: DeleteRowInput): DeleteRowArgs {
  return { id: input.id }
}

export function defineRowWrites<T extends RowTable, CreateInput extends RowFields = RowFields>(
  spec: RowWritesSpec<T, CreateInput>
) {
  const { names, format } = spec
  const build_create = buildCreate(spec)
  const build_edit = buildEdit(spec.editable)
  const apply_create = applyCreate(spec)
  const apply_edit = applyEdit(spec)
  const apply_delete = applyDelete(spec)

  const create = defineWrite({
    name: names.create,
    format,
    build: build_create,
    apply: apply_create
  })
  const edit = defineWrite({ name: names.edit, format, build: build_edit, apply: apply_edit })
  const remove = defineWrite({
    name: names.delete,
    format,
    build: buildDelete,
    apply: apply_delete
  })

  return { create, edit, delete: remove }
}
