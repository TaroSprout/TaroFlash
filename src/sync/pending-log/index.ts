import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database } from '@/platform/database'
import type { ChangeTx } from '../change-transaction'
import {
  appendUnsent,
  markSent,
  readPending,
  readUnsent,
  type NewChange,
  type UnsentChange
} from './entries'
import { installJournal, journaled } from './journal'
import { rebaser, type Lookup, type Pulled } from './rebase'
import { restoresFor } from './restore'

export type { UnsentChange } from './entries'

export type RecordedChange = NewChange & { apply: () => Promise<void> }

export type PendingLog = {
  record: (tx: ChangeTx, member_id: string, change: RecordedChange) => Promise<string>
  unsent: (member_id: string, limit?: number) => Promise<UnsentChange[]>
  markSent: (change_ids: readonly string[]) => Promise<void>
  rebase: (tx: ChangeTx, member_id: string, pulled: Pulled) => Promise<void>
  pending: (member_id: string) => Promise<UnsentChange[]>
}

async function record(tx: ChangeTx, member_id: string, change: RecordedChange): Promise<string> {
  const change_id = await appendUnsent(tx.raw, member_id, change)

  await journaled(tx.raw, change_id, change.apply)

  return change_id
}

export async function createPendingLog(
  db: Database,
  tables: readonly SQLiteTable[],
  registry: Lookup
): Promise<PendingLog> {
  const shapes = await installJournal(db, tables)
  const restores = restoresFor(shapes)
  const rebase = rebaser({ restores, registry })

  return {
    record,
    unsent: (member_id, limit) => readUnsent(db, member_id, limit),
    markSent: (change_ids) => markSent(db, change_ids),
    rebase,
    pending: (member_id) => readPending(db, member_id)
  }
}
