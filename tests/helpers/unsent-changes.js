import { createChangeTransactions } from '@/sync/change-transaction'
import { createMemberLog, installTriggers } from '@/sync/member-log'
import { createWriteRegistry } from '@/sync/registry'
import { pluck } from './pluck.js'

export async function memberLog(
  db,
  { tables = [], writes = [], transactions = createChangeTransactions(db, tables) } = {}
) {
  const shapes = await installTriggers(db, tables)
  const registry = createWriteRegistry()
  registry.register(writes)
  return createMemberLog(db, { shapes, registry, transactions })
}

export async function unsentEntries(db, member_id = 'member-a') {
  const log = await memberLog(db)
  return log.unsent(member_id)
}

export async function pendingEntries(db, member_id = 'member-a') {
  const rows = await db.query(
    'select change_id, member_id, write_name, format, args from unsent_changes where member_id = ? order by position',
    [member_id]
  )
  return rows.map((row) => ({ ...row, args: JSON.parse(row.args) }))
}

export async function cursorOf(db, member_id = 'member-a') {
  const log = await memberLog(db)
  return log.cursor(member_id)
}

export async function unsentIds(db, member_id = 'member-a') {
  const entries = await unsentEntries(db, member_id)
  return pluck(entries, 'change_id')
}

export async function lastUnsentId(db, member_id = 'member-a') {
  const ids = await unsentIds(db, member_id)
  return ids.at(-1)
}

export function sentIds(send, call = 0) {
  return pluck(send.mock.calls[call][0], 'change_id')
}

export async function seedUnsent(db, member_id, { write_name, format = 1, args = {} }) {
  const change_id = crypto.randomUUID()
  const encoded = JSON.stringify(args)

  await db.exec(
    'insert into unsent_changes (change_id, member_id, write_name, format, args) values (?, ?, ?, ?, ?)',
    [change_id, member_id, write_name, format, encoded]
  )
  return change_id
}

export function undoJournal(db) {
  return db.query('select change_id, table_name, op, key, row from unsent_undo order by position')
}

export async function undoJournalOps(db) {
  const rows = await db.query(
    "select op || ' ' || table_name as op from unsent_undo order by position"
  )
  return pluck(rows, 'op')
}
