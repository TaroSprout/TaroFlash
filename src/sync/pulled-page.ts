import { eq } from 'drizzle-orm'
import { driverError, typedQueries, type Executor, type TypedQueries } from '@/platform/database'
import type { ChangeTransactions, ChangeTx } from './change-transaction'
import type { PendingLog } from './pending-log'
import type { WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { syncCursors } from './tables/sync-cursors'
import type { ReplayableWrite } from './write'

type Lookup = Pick<WriteRegistry, 'find'>

export type PulledStore = {
  transactions: ChangeTransactions
  registry: Lookup
  log: PendingLog
}

type ReadyEntry = { entry: PulledEntry; write: ReplayableWrite }

type ApplyStep = { write: ReplayableWrite; args: unknown }

type Applicable = { ready: ReadyEntry[]; blocked: boolean }

type PullBatch = { member_id: string; ready: ReadyEntry[] }

export type AppliedPage = { blocked: boolean }

export async function readCursor(db: Executor, member_id: string): Promise<number> {
  const belongs_to_member = eq(syncCursors.member_id, member_id)

  const rows = await typedQueries(db)
    .select({ last_seq: syncCursors.last_seq })
    .from(syncCursors)
    .where(belongs_to_member)
    .catch(driverError)

  return rows[0]?.last_seq ?? 0
}

function writeCursor(tx: Executor, member_id: string, last_seq: number) {
  return typedQueries(tx)
    .insert(syncCursors)
    .values({ member_id, last_seq })
    .onConflictDoUpdate({ target: syncCursors.member_id, set: { last_seq } })
    .catch(driverError)
}

function applicable(entries: readonly PulledEntry[], registry: Lookup): Applicable {
  const ready: ReadyEntry[] = []

  for (const entry of entries) {
    const lookup = registry.find(entry.write_name, entry.format)

    if (lookup.status !== 'found') return { ready, blocked: true }

    ready.push({ entry, write: lookup.write })
  }

  return { ready, blocked: false }
}

async function applyAll(queries: TypedQueries, member_id: string, steps: readonly ApplyStep[]) {
  for (const { write, args } of steps) await write.apply(queries, args, member_id)
}

async function applyFresh(tx: ChangeTx, batch: PullBatch, log: PendingLog) {
  const { member_id, ready } = batch
  const pulled_steps = ready.map(({ entry, write }) => ({ write, args: entry.args }))
  const pulled_ids = ready.map(({ entry }) => entry.change_id)

  const apply = () => applyAll(tx.queries, member_id, pulled_steps)

  await log.rebase(tx, member_id, { pulled_ids, apply })

  const last_seq = ready[ready.length - 1].entry.seq

  await writeCursor(tx.raw, member_id, last_seq)
}

function applyPage({ member_id, ready }: PullBatch, log: PendingLog) {
  return async (tx: ChangeTx): Promise<void> => {
    const cursor = await readCursor(tx.raw, member_id)
    const fresh = ready.filter(({ entry }) => entry.seq > cursor)

    if (fresh.length === 0) return

    await applyFresh(tx, { member_id, ready: fresh }, log)
  }
}

export async function applyPulledPage(
  store: PulledStore,
  member_id: string,
  entries: readonly PulledEntry[]
): Promise<AppliedPage> {
  const { ready, blocked } = applicable(entries, store.registry)

  if (ready.length === 0) return { blocked }

  const apply = applyPage({ member_id, ready }, store.log)

  await store.transactions.change(apply)

  return { blocked }
}
