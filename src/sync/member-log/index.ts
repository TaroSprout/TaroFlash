import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database } from '@/platform/database'
import type { ChangeTransactions, ChangeTx } from '../change-transaction'
import type { WriteRegistry } from '../registry'
import type { PulledEntry } from '../remote'
import { applyJournaled, type Change } from './changes'
import { readCursor } from './cursor'
import { appendUnsent, markSent, readUnsent, type UnsentChange } from './entries'
import { installJournal } from './journal'
import { pageApplier, type AppliedPage } from './page'
import { restoresFor } from './restore'

export type { UnsentChange } from './entries'

export type MemberLog = {
  record: <Args>(tx: ChangeTx, member_id: string, change: Change<Args>) => Promise<void>
  unsent: (member_id: string, limit?: number) => Promise<UnsentChange[]>
  markSent: (change_ids: readonly string[]) => Promise<void>
  cursor: (member_id: string) => Promise<number>
  applyPage: (member_id: string, entries: readonly PulledEntry[]) => Promise<AppliedPage>
}

type MemberLogParts = {
  tables: readonly SQLiteTable[]
  registry: WriteRegistry
  transactions: ChangeTransactions
}

async function record<Args>(tx: ChangeTx, member_id: string, change: Change<Args>): Promise<void> {
  const change_id = await appendUnsent(tx.raw, member_id, change)

  await applyJournaled(tx, member_id, { ...change, change_id })
}

export async function createMemberLog(
  db: Database,
  { tables, registry, transactions }: MemberLogParts
): Promise<MemberLog> {
  const shapes = await installJournal(db, tables)
  const restores = restoresFor(shapes)

  return {
    record,
    unsent: (member_id, limit) => readUnsent(db, member_id, limit),
    markSent: (change_ids) => markSent(db, change_ids),
    cursor: (member_id) => readCursor(db, member_id),
    applyPage: pageApplier({ transactions, registry, restores })
  }
}
