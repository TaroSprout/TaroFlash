import { desc, eq, inArray, sql } from 'drizzle-orm'
import {
  driverError,
  typedQueries,
  type Executor,
  type SqlValue,
  type StatementWrite
} from '@/platform/database'
import type { RecordedTx } from './table-changes'
import { unsentChanges } from './tables/unsent-changes'
import { unsentUndo } from './tables/unsent-undo'
import { literal, quoted, type TableShape } from './undo-journal'

type Source = 'key' | 'row'

type Fragment = { sql: string; sources: readonly Source[] }

type Restore = { sql: string; sources: readonly Source[]; verb: StatementWrite['verb'] }

type Restores = { insert: Restore; update: Restore | null; delete: Restore }

export type Rewinder = ReadonlyMap<string, Restores>

type JournalRow = { table_name: string; op: string; key: string; row: string | null }

type RewindTx = { tx: Executor; recorded: Pick<RecordedTx, 'note'> }

function picked(column: string, source: Source): Fragment {
  const path = literal(`$.${quoted(column)}`)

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

  return { sql: text, sources: where.sources, verb: 'delete' }
}

function undoUpdate(shape: TableShape): Restore | null {
  const settable = shape.columns.filter((column) => !shape.key.includes(column))

  if (settable.length === 0) return null

  const sets = settable.map((column) => assigned(column, 'row', '='))
  const set = joined(sets, ', ')
  const where = keyMatch(shape)
  const text = `UPDATE ${quoted(shape.name)} SET ${set.sql} WHERE ${where.sql}`

  return { sql: text, sources: [...set.sources, ...where.sources], verb: 'update' }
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

  return { sql: text, sources: value.sources, verb: 'insert' }
}

function restoresFor(shape: TableShape) {
  const restores = {
    insert: undoInsert(shape),
    update: undoUpdate(shape),
    delete: undoDelete(shape)
  }

  return [shape.name, restores] as const
}

export function createRewinder(shapes: readonly TableShape[]): Rewinder {
  const entries = shapes.map(restoresFor)

  return new Map(entries)
}

function memberChanges(tx: Executor, member_id: string) {
  const belongs_to_member = eq(unsentChanges.member_id, member_id)

  return typedQueries(tx)
    .select({ change_id: unsentChanges.change_id })
    .from(unsentChanges)
    .where(belongs_to_member)
}

function readJournal(tx: Executor, member_id: string): Promise<JournalRow[]> {
  const columns = {
    table_name: unsentUndo.table_name,
    op: unsentUndo.op,
    key: sql<string>`${unsentUndo.key}`,
    row: sql<string | null>`${unsentUndo.row}`
  }

  const same_change = eq(unsentUndo.change_id, unsentChanges.change_id)
  const belongs_to_member = eq(unsentChanges.member_id, member_id)
  const newest_first = desc(unsentUndo.position)

  return typedQueries(tx)
    .select(columns)
    .from(unsentUndo)
    .innerJoin(unsentChanges, same_change)
    .where(belongs_to_member)
    .orderBy(newest_first)
    .catch(driverError)
}

function clearJournal(tx: Executor, member_id: string) {
  const changes = memberChanges(tx, member_id)
  const of_member = inArray(unsentUndo.change_id, changes)

  return typedQueries(tx).delete(unsentUndo).where(of_member).catch(driverError)
}

function restoreOf(rewinder: Rewinder, entry: JournalRow): Restore | null {
  const restores = rewinder.get(entry.table_name)

  if (!restores)
    throw new Error(`undo journal names ${entry.table_name}, which the engine was not given`)

  return restores[entry.op as keyof Restores]
}

async function restoreRow(rewind_tx: RewindTx, rewinder: Rewinder, entry: JournalRow) {
  const restore = restoreOf(rewinder, entry)

  if (!restore) return

  const values: Record<Source, SqlValue> = { key: entry.key, row: entry.row }
  const params = restore.sources.map((source) => values[source])

  await rewind_tx.tx.exec(restore.sql, params)

  rewind_tx.recorded.note({ verb: restore.verb, table: entry.table_name, touched: 1 })
}

export async function rewindUnsent(rewind_tx: RewindTx, member_id: string, rewinder: Rewinder) {
  const { tx } = rewind_tx

  await tx.exec('PRAGMA defer_foreign_keys = ON')

  const journal = await readJournal(tx, member_id)

  for (const entry of journal) await restoreRow(rewind_tx, rewinder, entry)

  if (journal.length > 0) await clearJournal(tx, member_id)
}
