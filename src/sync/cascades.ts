import { getTableName } from 'drizzle-orm'
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { TableChanges } from './table-changes'

type Dependents = Map<SQLiteTable, SQLiteTable[]>

function cascadeParents(table: SQLiteTable) {
  const { foreignKeys } = getTableConfig(table)
  const cascading = foreignKeys.filter((fk) => fk.onDelete === 'cascade')

  return cascading.map((fk) => fk.reference().foreignTable)
}

function assertKnown(tables: ReadonlySet<SQLiteTable>, parent: SQLiteTable, child: SQLiteTable) {
  if (tables.has(parent)) return

  const parent_name = getTableName(parent)
  const child_name = getTableName(child)

  throw new Error(`${child_name} cascades from ${parent_name}, which the engine was not given`)
}

function dependentsOf(tables: readonly SQLiteTable[]): Dependents {
  const known = new Set(tables)
  const empty = tables.map((table) => [table, []] as [SQLiteTable, SQLiteTable[]])
  const dependents: Dependents = new Map(empty)

  for (const child of tables) {
    const parents = cascadeParents(child)

    parents.forEach((parent) => assertKnown(known, parent, child))
    parents.forEach((parent) => dependents.get(parent)?.push(child))
  }

  return dependents
}

function closureOf(root: SQLiteTable, dependents: Dependents): readonly SQLiteTable[] {
  const reached = new Set<SQLiteTable>([root])

  for (const table of reached) {
    const children = dependents.get(table) ?? []

    children.forEach((child) => reached.add(child))
  }

  return [...reached]
}

function closures(tables: readonly SQLiteTable[]) {
  const dependents = dependentsOf(tables)
  const entries = tables.map((table) => [table, closureOf(table, dependents)] as const)

  return new Map(entries)
}

export function cascadeWidener(tables: readonly SQLiteTable[]) {
  const closure = closures(tables)

  return (changes: TableChanges): readonly SQLiteTable[] => {
    const cascaded = changes.removed.flatMap((table) => closure.get(table) ?? [table])
    const widened = new Set([...changes.changed, ...changes.removed, ...cascaded])

    return [...widened]
  }
}

export type CascadeWidener = ReturnType<typeof cascadeWidener>
