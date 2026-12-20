import type { SQLiteTable } from 'drizzle-orm/sqlite-core'

export type TableChanges = {
  changed: readonly SQLiteTable[]
  removed: readonly SQLiteTable[]
}

export const NO_TABLE_CHANGES: TableChanges = { changed: [], removed: [] }

export function changedWhen(rows: readonly unknown[], table: SQLiteTable): TableChanges {
  if (rows.length === 0) return NO_TABLE_CHANGES

  return { changed: [table], removed: [] }
}

export function removedWhen(rows: readonly unknown[], table: SQLiteTable): TableChanges {
  if (rows.length === 0) return NO_TABLE_CHANGES

  return { changed: [], removed: [table] }
}

export function joinChanges(...parts: readonly TableChanges[]): TableChanges {
  const changed = parts.flatMap((part) => part.changed)
  const removed = parts.flatMap((part) => part.removed)

  return { changed, removed }
}
