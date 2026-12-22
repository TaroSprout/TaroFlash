import type { SQLWrapper } from 'drizzle-orm'
import type { Executor, SqlValue } from '@/platform/database'
import { givenByName } from '@/utils/sync/given-by-name'
import { literal, quoted } from '@/utils/sync/sql-text'
import { clearJournal, readJournal, type JournaledOp, type JournalRow } from './journal'
import type { TableShape } from './shapes'

type Source = 'key' | 'row'

type Fragment = { sql: string; sources: readonly Source[] }

type Restore = Fragment

type TableRestores = Record<JournaledOp, Restore | null>

export type Restores = ReadonlyMap<string, TableRestores>

function picked(column: string, source: Source): Fragment {
  const name = quoted(column)
  const path = literal(`$.${name}`)

  return { sql: `json_extract(?, ${path})`, sources: [source] }
}

function joined(fragments: readonly Fragment[], separator: string): Fragment {
  const text = fragments.map((fragment) => fragment.sql).join(separator)
  const sources = fragments.flatMap((fragment) => fragment.sources)

  return { sql: text, sources }
}

function assigned(column: string, source: Source, operator: string): Fragment {
  const value = picked(column, source)

  return { sql: `${quoted(column)} ${operator} ${value.sql}`, sources: value.sources }
}

function keyMatch(shape: TableShape): Fragment {
  const matches = shape.key.map((column) => assigned(column, 'key', '='))

  return joined(matches, ' AND ')
}

function undoInsert(shape: TableShape): Restore {
  const where = keyMatch(shape)
  const text = `DELETE FROM ${quoted(shape.name)} WHERE ${where.sql}`

  return { sql: text, sources: where.sources }
}

function undoUpdate(shape: TableShape): Restore | null {
  const settable = shape.columns.filter((column) => !shape.key.includes(column))

  if (settable.length === 0) return null

  const sets = settable.map((column) => assigned(column, 'row', '='))
  const set = joined(sets, ', ')
  const where = keyMatch(shape)
  const text = `UPDATE ${quoted(shape.name)} SET ${set.sql} WHERE ${where.sql}`

  return { sql: text, sources: [...set.sources, ...where.sources] }
}

function pickedFrom(shape: TableShape) {
  return (column: string) => {
    const source = shape.key.includes(column) ? 'key' : 'row'

    return picked(column, source)
  }
}

function undoDelete(shape: TableShape): Restore {
  const columns = [...new Set([...shape.key, ...shape.columns])]
  const pick = pickedFrom(shape)
  const values = columns.map(pick)
  const value = joined(values, ', ')
  const names = columns.map(quoted).join(', ')
  const text = `INSERT INTO ${quoted(shape.name)} (${names}) VALUES (${value.sql})`

  return { sql: text, sources: value.sources }
}

function restoresOf(shape: TableShape) {
  const restores = {
    insert: undoInsert(shape),
    update: undoUpdate(shape),
    delete: undoDelete(shape)
  }

  return [shape.name, restores] as const
}

export function restoresFor(shapes: readonly TableShape[]): Restores {
  const entries = shapes.map(restoresOf)

  return new Map(entries)
}

function restoreOf(restores: Restores, entry: JournalRow): Restore | null {
  const table = givenByName(restores, entry.table_name, 'undo journal names')

  return table[entry.op]
}

async function restoreRow(tx: Executor, restores: Restores, entry: JournalRow) {
  const restore = restoreOf(restores, entry)

  if (!restore) return

  const values: Record<Source, SqlValue> = { key: entry.key, row: entry.row }
  const params = restore.sources.map((source) => values[source])

  await tx.exec(restore.sql, params)
}

export async function rewindJournal(tx: Executor, pending: SQLWrapper, restores: Restores) {
  await tx.exec('PRAGMA defer_foreign_keys = ON')

  const journal = await readJournal(tx, pending)

  for (const entry of journal) await restoreRow(tx, restores, entry)

  if (journal.length > 0) await clearJournal(tx, pending)
}
