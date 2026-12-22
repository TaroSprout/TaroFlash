import { and, exists } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, type TypedQueries } from '@/platform/database'
import { defineWrite, ownRow, type OwnedParent, type WriteContext } from '@/sync'
import type { PlaceInput, Placer } from './placement'

type MovableTable = SQLiteTable & {
  id: SQLiteColumn
  member_id: SQLiteColumn
  updated_at: SQLiteColumn
  rank: SQLiteColumn
}

type GroupInput<K extends string> = { [key in K]: string }

type MoveInput<K extends string> = { id: string } & PlaceInput<K>

type MoveArgs<K extends string> = { id: string; rank: string; updated_at: string } & GroupInput<K>

type MoveSpec<T extends MovableTable, K extends string> = {
  name: string
  format: number
  table: T
  placed: Placer<K>
  parent?: OwnedParent & { key: K }
}

type MoveTarget<K extends string> = { args: MoveArgs<K>; member_id: string }

function parentField<K extends string>(
  parent: MoveSpec<MovableTable, K>['parent'],
  given: GroupInput<K>
) {
  const entries = parent ? [[parent.key, given[parent.key]]] : []

  return Object.fromEntries(entries) as GroupInput<K>
}

function movableRow<T extends MovableTable, K extends string>(
  tx: TypedQueries,
  spec: MoveSpec<T, K>,
  { args, member_id }: MoveTarget<K>
) {
  const { table, parent } = spec
  const own_row = ownRow(table, args.id, member_id)

  if (!parent) return own_row

  const own_parent = ownRow(parent.table, args[parent.key], member_id)
  const found_parent = tx.select({ id: parent.table.id }).from(parent.table).where(own_parent)
  const parent_exists = exists(found_parent)

  return and(own_row, parent_exists)
}

export function defineMove<T extends MovableTable, K extends string = never>(spec: MoveSpec<T, K>) {
  const { name, format, table, placed, parent } = spec

  async function build(ctx: WriteContext, input: MoveInput<K>): Promise<MoveArgs<K>> {
    const { rank } = await placed.place(ctx.tx, ctx.member_id, input)
    const updated_at = ctx.now.toISOString()
    const parent_field = parentField(parent, input)

    return { id: input.id, rank, updated_at, ...parent_field }
  }

  async function apply(tx: TypedQueries, args: MoveArgs<K>, member_id: string) {
    const { rank, updated_at } = args
    const parent_field = parentField(parent, args)
    const changes = { ...parent_field, rank, updated_at } as T['$inferInsert']
    const where = movableRow(tx, spec, { args, member_id })

    await tx.update(table).set(changes).where(where).catch(driverError)
  }

  return defineWrite({ name, format, build, apply })
}
