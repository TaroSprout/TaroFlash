import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database, Executor } from '@/platform/database'

export type TableShape = { name: string; columns: readonly string[]; key: readonly string[] }

type ColumnInfo = { name: string; pk: number }

type JournaledOp = 'insert' | 'update' | 'delete'

type TriggerSpec = { op: JournaledOp; timing: 'BEFORE' | 'AFTER'; event: string; image: string }

const TRIGGERS: readonly TriggerSpec[] = [
  { op: 'insert', timing: 'AFTER', event: 'INSERT', image: 'NEW' },
  { op: 'update', timing: 'BEFORE', event: 'UPDATE', image: 'OLD' },
  { op: 'delete', timing: 'AFTER', event: 'DELETE', image: 'OLD' }
]

const CONTEXT_TABLE = 'CREATE TEMP TABLE IF NOT EXISTS undo_context (change_id TEXT)'

const CONTEXT_ROW =
  'INSERT INTO temp.undo_context (change_id) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM temp.undo_context)'

const SET_CONTEXT = 'UPDATE temp.undo_context SET change_id = ?'

const ROWID = 'rowid'

export function quoted(name: string): string {
  return `"${name.replaceAll('"', '""')}"`
}

export function literal(text: string): string {
  return `'${text.replaceAll("'", "''")}'`
}

const COLUMN_INFO = 'SELECT name, pk FROM pragma_table_info(?) ORDER BY cid'

function keyOf(columns: readonly ColumnInfo[]): readonly string[] {
  const keyed = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk)

  if (keyed.length === 0) return [ROWID]

  return keyed.map((column) => column.name)
}

export async function tableShape(tx: Executor, table: SQLiteTable): Promise<TableShape> {
  const name = getTableName(table)
  const info = await tx.query<ColumnInfo>(COLUMN_INFO, [name])

  if (info.length === 0) throw new Error(`the undo journal found no table named ${name}`)

  const columns = info.map((column) => column.name)
  const key = keyOf(info)

  return { name, columns, key }
}

function jsonOf(names: readonly string[], image: string) {
  const pairs = names.map((name) => `${literal(name)}, ${image}.${quoted(name)}`)

  return `json_object(${pairs.join(', ')})`
}

function triggerSql(shape: TableShape, spec: TriggerSpec) {
  const { name, columns, key } = shape
  const trigger = quoted(`undo_${name}_${spec.op}`)
  const key_json = jsonOf(key, spec.image)
  const row_json = spec.op === 'insert' ? 'NULL' : jsonOf(columns, spec.image)
  const entry = `SELECT change_id, ${literal(name)}, ${literal(spec.op)}, ${key_json}, ${row_json} FROM undo_context`
  const record = `INSERT INTO unsent_undo (change_id, table_name, op, key, row) ${entry};`
  const active = '(SELECT change_id FROM undo_context) IS NOT NULL'

  return `CREATE TEMP TRIGGER IF NOT EXISTS ${trigger} ${spec.timing} ${spec.event} ON ${quoted(name)} WHEN ${active} BEGIN ${record} END`
}

function triggersFor(shapes: readonly TableShape[]) {
  return shapes.flatMap((shape) => TRIGGERS.map((spec) => triggerSql(shape, spec)))
}

async function shapesOf(tx: Executor, tables: readonly SQLiteTable[]) {
  const shapes: TableShape[] = []

  for (const table of tables) {
    const shape = await tableShape(tx, table)

    shapes.push(shape)
  }

  return shapes
}

export function installUndoJournal(
  db: Database,
  tables: readonly SQLiteTable[]
): Promise<readonly TableShape[]> {
  return db.transaction(async (tx) => {
    const shapes = await shapesOf(tx, tables)
    const triggers = triggersFor(shapes)
    const statements = [CONTEXT_TABLE, CONTEXT_ROW, ...triggers]

    for (const statement of statements) await tx.exec(statement)

    return shapes
  })
}

export async function journaled<T>(tx: Executor, change_id: string, run: () => Promise<T>) {
  await tx.exec(SET_CONTEXT, [change_id])

  const result = await run()

  await tx.exec(SET_CONTEXT, [null])

  return result
}
