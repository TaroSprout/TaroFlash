import { literal, quoted } from '@/utils/sync/sql-text'
import { JOURNAL_TABLE, type JournaledOp } from './journal'
import type { TableShape } from './shapes'
import { markTouched } from './touched'

type TriggerSpec = { op: JournaledOp; timing: 'BEFORE' | 'AFTER'; event: string; image: string }

const TRIGGERS: readonly TriggerSpec[] = [
  { op: 'insert', timing: 'AFTER', event: 'INSERT', image: 'NEW' },
  { op: 'update', timing: 'BEFORE', event: 'UPDATE', image: 'OLD' },
  { op: 'delete', timing: 'AFTER', event: 'DELETE', image: 'OLD' }
]

function jsonOf(names: readonly string[], image: string) {
  const pairs = names.map((name) => `${literal(name)}, ${image}.${quoted(name)}`)

  return `json_object(${pairs.join(', ')})`
}

function triggerSql(shape: TableShape, spec: TriggerSpec) {
  const { name, columns, key } = shape
  const trigger = quoted(`undo_${name}_${spec.op}`)
  const key_json = jsonOf(key, spec.image)
  const row_json = spec.op === 'insert' ? 'NULL' : jsonOf(columns, spec.image)
  const entry = `SELECT change_id, ${literal(name)}, ${literal(spec.op)}, ${key_json}, ${row_json} FROM undo_context WHERE change_id IS NOT NULL`
  const record = `INSERT INTO ${quoted(JOURNAL_TABLE)} (change_id, table_name, op, key, row) ${entry};`

  return `CREATE TEMP TRIGGER IF NOT EXISTS ${trigger} ${spec.timing} ${spec.event} ON ${quoted(name)} BEGIN ${markTouched(name)} ${record} END`
}

export function triggersFor(shapes: readonly TableShape[]) {
  return shapes.flatMap((shape) => TRIGGERS.map((spec) => triggerSql(shape, spec)))
}
