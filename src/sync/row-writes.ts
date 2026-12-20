import { and, eq } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, type TypedQueries } from '@/platform/database'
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

type Insert<T extends RowTable> = T['$inferInsert']

type RowFieldsOf<T extends RowTable, K extends Column<T>> = Partial<Pick<Insert<T>, K>>

type ChooseAtCreate<Extra> = (
  tx: TypedQueries,
  member_id: string,
  extra: Extra
) => Promise<RowFields>

type ParentGuard<T extends RowTable> = OwnedParent & { key: Column<T> }

export type RowWritesSpec<
  T extends RowTable,
  E extends Column<T>,
  F extends Column<T> = never,
  Extra = unknown
> = {
  table: T
  format: number
  names: { create: string; edit: string; delete: string }
  editable: readonly E[]
  fixed_at_create?: readonly F[]
  atCreate?: ChooseAtCreate<Extra>
  parent?: ParentGuard<T>
}

export type CreateRowInput<T extends RowTable, E extends Column<T>, Extra> = RowFieldsOf<T, E> &
  Extra

export type EditRowInput<T extends RowTable, E extends Column<T>> = {
  id: string
  fields: RowFieldsOf<T, E>
}

export type DeleteRowInput = { id: string }

export type CreateRowArgs<T extends RowTable, E extends Column<T>, F extends Column<T>> = {
  id: string
  created_at: string
  fields: RowFieldsOf<T, E | F>
}

export type EditRowArgs<T extends RowTable, E extends Column<T>> = {
  id: string
  updated_at: string
  fields: RowFieldsOf<T, E>
}

export type DeleteRowArgs = { id: string }

function pick<R extends object, K extends keyof R & string>(
  fields: R,
  keys: readonly K[]
): Partial<Pick<R, K>> {
  const named = keys.filter((key) => key in fields)
  const entries = named.map((key) => [key, fields[key]])

  return Object.fromEntries(entries) as Partial<Pick<R, K>>
}

function ownRow(table: RowTable, id: string, member_id: string) {
  const same_id = eq(table.id, id)
  const same_member = eq(table.member_id, member_id)

  return and(same_id, same_member)
}

function insertPlain<T extends RowTable>(tx: TypedQueries, table: T, row: T['$inferInsert']) {
  return tx.insert(table).values(row).onConflictDoNothing().catch(driverError)
}

function applyCreate<T extends RowTable, E extends Column<T>, F extends Column<T>, Extra>(
  spec: RowWritesSpec<T, E, F, Extra>
): ApplyWrite<CreateRowArgs<T, E, F>> {
  const { table, parent } = spec
  const copied = [...spec.editable, ...(spec.fixed_at_create ?? [])]

  return async (tx, args, member_id) => {
    const { id, created_at } = args
    const fields = pick(args.fields, copied)
    const row = { ...fields, id, member_id, created_at }

    const inserting = parent
      ? insertUnderParent(tx, { table, row, parent })
      : insertPlain(tx, table, row as T['$inferInsert'])

    await inserting
  }
}

function applyEdit<T extends RowTable, E extends Column<T>, F extends Column<T>, Extra>(
  spec: RowWritesSpec<T, E, F, Extra>
): ApplyWrite<EditRowArgs<T, E>> {
  const { table } = spec

  return async (tx, args, member_id) => {
    const fields = pick(args.fields, spec.editable)
    const changes = { ...fields, updated_at: args.updated_at } as T['$inferInsert']
    const where = ownRow(table, args.id, member_id)

    await tx.update(table).set(changes).where(where).catch(driverError)
  }
}

function applyDelete<T extends RowTable>(table: T): ApplyWrite<DeleteRowArgs> {
  return async (tx, args, member_id) => {
    const where = ownRow(table, args.id, member_id)

    await tx.delete(table).where(where).catch(driverError)
  }
}

function buildCreate<T extends RowTable, E extends Column<T>, F extends Column<T>, Extra>(
  spec: RowWritesSpec<T, E, F, Extra>
) {
  const copied = [...spec.editable, ...(spec.fixed_at_create ?? [])]

  return async (
    ctx: WriteContext,
    input: CreateRowInput<T, E, Extra>
  ): Promise<CreateRowArgs<T, E, F>> => {
    const { tx, member_id, now } = ctx
    const chosen = await spec.atCreate?.(tx, member_id, input)
    const minted_at = now.getTime()
    const id = newDeviceId(minted_at)
    const created_at = now.toISOString()
    const supplied = { ...input, ...chosen } as RowFieldsOf<T, E | F>
    const fields = pick(supplied, copied)

    return { id, created_at, fields }
  }
}

function buildEdit<T extends RowTable, E extends Column<T>>(editable: readonly E[]) {
  return ({ now }: WriteContext, input: EditRowInput<T, E>): EditRowArgs<T, E> => {
    const updated_at = now.toISOString()
    const fields = pick(input.fields, editable)

    return { id: input.id, updated_at, fields }
  }
}

function buildDelete(_ctx: WriteContext, input: DeleteRowInput): DeleteRowArgs {
  return { id: input.id }
}

export function defineRowWrites<
  T extends RowTable,
  const E extends Column<T>,
  const F extends Column<T> = never,
  Extra = unknown
>(spec: RowWritesSpec<T, E, F, Extra>) {
  const { names, format } = spec
  const build_create = buildCreate(spec)
  const build_edit = buildEdit<T, E>(spec.editable)
  const apply_create = applyCreate(spec)
  const apply_edit = applyEdit(spec)
  const apply_delete = applyDelete(spec.table)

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
