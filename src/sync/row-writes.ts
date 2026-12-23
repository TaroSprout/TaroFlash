import { and, eq } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, type TypedQueries } from '@/platform/database'
import { newDeviceId } from './ids'
import { insertUnderParent, type OwnedParent } from './under-parent'
import { defineWrite, type ApplyWrite, type WriteContext } from './write'

type OwnedTable = SQLiteTable & { id: SQLiteColumn; member_id: SQLiteColumn }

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

type Nothing = Record<never, never>

type Placed<I, R> = {
  place: (tx: TypedQueries, member_id: string, input: I) => Promise<R>
}

type ParentKeyInput<K extends string> = { [key in K]: string }

type ParentGuard<K extends string> = OwnedParent & { key: K }

export type RowWritesSpec<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T> = never,
  I extends ParentKeyInput<K> = ParentKeyInput<K>,
  R extends object = Nothing
> = {
  table: T
  format: number
  names: { create: string; edit: string; delete: string }
  editable: readonly E[]
  parent?: ParentGuard<K>
  placed?: Placed<I, R>
}

export type CreateRowInput<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T>,
  I extends ParentKeyInput<K>
> = RowFieldsOf<T, E> & I

export type EditRowInput<T extends RowTable, E extends Column<T>> = {
  id: string
  fields: RowFieldsOf<T, E>
}

export type DeleteRowInput = { id: string }

export type CreateRowArgs<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T>,
  R extends object
> = {
  id: string
  created_at: string
  fields: RowFieldsOf<T, E> & Partial<ParentKeyInput<K>> & Partial<R>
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

export function ownRow(table: OwnedTable, id: string, member_id: string) {
  const same_id = eq(table.id, id)
  const same_member = eq(table.member_id, member_id)

  return and(same_id, same_member)
}

function insertPlain<T extends RowTable>(tx: TypedQueries, table: T, row: T['$inferInsert']) {
  return tx.insert(table).values(row).onConflictDoNothing().catch(driverError)
}

function applyCreate<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T>,
  I extends ParentKeyInput<K>,
  R extends object
>(spec: RowWritesSpec<T, E, K, I, R>): ApplyWrite<CreateRowArgs<T, E, K, R>> {
  const { table, parent } = spec
  const parent_keys = parent ? [parent.key] : []
  const rank_keys = spec.placed ? ['rank'] : []
  const copied = [...spec.editable, ...parent_keys, ...rank_keys]

  return async (tx, args, member_id) => {
    const { id, created_at } = args
    const stored: RowFields = args.fields
    const fields = pick(stored, copied)
    const row = { ...fields, id, member_id, created_at }

    const inserting = parent
      ? insertUnderParent(tx, { table, row, parent })
      : insertPlain(tx, table, row as T['$inferInsert'])

    await inserting
  }
}

function applyEdit<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T>,
  I extends ParentKeyInput<K>,
  R extends object
>(spec: RowWritesSpec<T, E, K, I, R>): ApplyWrite<EditRowArgs<T, E>> {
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

function parentField<K extends string>(
  parent: ParentGuard<K> | undefined,
  input: ParentKeyInput<K>
): Partial<ParentKeyInput<K>> {
  if (!parent) return {}

  return pick(input, [parent.key])
}

async function placeRow<I extends object, R extends object>(
  placed: Placed<I, R> | undefined,
  ctx: WriteContext,
  input: I
): Promise<Partial<R>> {
  if (!placed) return {}

  return placed.place(ctx.tx, ctx.member_id, input)
}

function buildCreate<
  T extends RowTable,
  E extends Column<T>,
  K extends Column<T>,
  I extends ParentKeyInput<K>,
  R extends object
>(spec: RowWritesSpec<T, E, K, I, R>) {
  return async (
    ctx: WriteContext,
    input: CreateRowInput<T, E, K, I>
  ): Promise<CreateRowArgs<T, E, K, R>> => {
    const editable_input: RowFieldsOf<T, E> = input
    const editable_fields = pick(editable_input, spec.editable)
    const parent_field = parentField(spec.parent, input)
    const placed_at = await placeRow(spec.placed, ctx, input)
    const fields = { ...editable_fields, ...parent_field, ...placed_at }

    const minted_at = ctx.now.getTime()
    const id = newDeviceId(minted_at)
    const created_at = ctx.now.toISOString()

    return { id, created_at, fields }
  }
}

function createdRow({ id }: { id: string }) {
  return { id }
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
  const K extends Column<T> = never,
  I extends ParentKeyInput<K> = ParentKeyInput<K>,
  R extends object = Nothing
>(spec: RowWritesSpec<T, E, K, I, R>) {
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
    apply: apply_create,
    respond: createdRow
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
