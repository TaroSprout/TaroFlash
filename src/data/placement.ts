import { and, eq, inArray, max } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, type TypedQueries } from '@/platform/database'
import { rankBetween, type RankNeighbours } from './rank'

type TextColumn = SQLiteColumn & { _: { data: string; notNull: true } }

type PlacedTable = SQLiteTable & { id: TextColumn; member_id: SQLiteColumn }

type NeighbourKey = 'after' | 'before'

type GroupKey<C> = C extends SQLiteColumn ? C['_']['name'] : never

export type PlaceInput<K extends string = never> = {
  [key in NeighbourKey | K]: key extends NeighbourKey ? string | null : string
}

type PlaceRequest = { after?: string | null; before?: string | null; [key: string]: unknown }

type PlacementSpec<C extends SQLiteColumn | undefined> = {
  table: PlacedTable
  rank: TextColumn
  within?: C
}

type Siblings = {
  spec: PlacementSpec<SQLiteColumn | undefined>
  member_id: string
  request: PlaceRequest
}

export type Placer<K extends string = never> = {
  place: (tx: TypedQueries, member_id: string, input: PlaceInput<K>) => Promise<{ rank: string }>
}

function siblingsWhere({ spec, member_id, request }: Siblings) {
  const same_member = eq(spec.table.member_id, member_id)

  if (!spec.within) return same_member

  const same_group = eq(spec.within, request[spec.within.name])

  return and(same_member, same_group)
}

async function topRank(tx: TypedQueries, siblings: Siblings) {
  const { table, rank } = siblings.spec
  const where = siblingsWhere(siblings)
  const top_rank = max(rank)

  const [row] = await tx.select({ top: top_rank }).from(table).where(where).catch(driverError)

  return row?.top ?? null
}

async function namedRanks(tx: TypedQueries, siblings: Siblings, ids: string[]) {
  const { table, rank } = siblings.spec
  const in_siblings = siblingsWhere(siblings)
  const named = inArray(table.id, ids)
  const where = and(in_siblings, named)

  const rows = await tx.select({ id: table.id, rank }).from(table).where(where).catch(driverError)

  const entries = rows.map((row) => [row.id, row.rank] as const)

  return new Map(entries)
}

function namedRank(ranks: Map<string, string>, id: string | null) {
  if (id === null) return null

  const rank = ranks.get(id)

  if (rank === undefined) throw new Error(`Neighbour ${id} is not among the row's siblings`)

  return rank
}

async function neighbourRanks(tx: TypedQueries, siblings: Siblings): Promise<RankNeighbours> {
  const after = siblings.request.after ?? null
  const before = siblings.request.before ?? null

  if (after === null && before === null) {
    const prev = await topRank(tx, siblings)

    return { prev, next: null }
  }

  const ids = [after, before].filter((id) => id !== null)
  const ranks = await namedRanks(tx, siblings, ids)

  return { prev: namedRank(ranks, after), next: namedRank(ranks, before) }
}

export function placement<C extends SQLiteColumn | undefined = undefined>(
  spec: PlacementSpec<C>
): Placer<GroupKey<C>> {
  async function place(tx: TypedQueries, member_id: string, request: PlaceRequest) {
    const siblings = { spec, member_id, request }
    const neighbours = await neighbourRanks(tx, siblings)
    const rank = rankBetween(neighbours)

    return { rank }
  }

  return { place }
}
