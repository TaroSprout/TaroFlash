import { eq } from 'drizzle-orm'
import { driverError, typedQueries, type Database, type Executor } from '@/platform/database'
import type { WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { joinChanges, NO_TABLE_CHANGES, type TableChanges } from './table-changes'
import { syncCursors } from './tables/sync-cursors'
import { dropUnsent, readUnsent, type UnsentChange } from './unsent'
import type { ReplayableWrite } from './write'

type Lookup = Pick<WriteRegistry, 'find'>

export type PulledStore = { db: Database; registry: Lookup }

type ReadyEntry = { entry: PulledEntry; write: ReplayableWrite }

type ApplyStep = { write: ReplayableWrite; args: unknown }

type Applicable = { ready: ReadyEntry[]; blocked: boolean }

type PullBatch = { member_id: string; ready: ReadyEntry[] }

export type AppliedPage = { changes: TableChanges; blocked: boolean }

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

async function applyAll(tx: Executor, member_id: string, steps: readonly ApplyStep[]) {
  const applied: TableChanges[] = []

  for (const { write, args } of steps) {
    const changes = await write.apply(tx, args, member_id)

    applied.push(changes)
  }

  return joinChanges(...applied)
}

function replayable(change: UnsentChange, registry: Lookup): ApplyStep {
  const lookup = registry.find(change.write_name, change.format)

  if (lookup.status !== 'found') throw new Error(`unsent write ${change.write_name} is not known`)

  return { write: lookup.write, args: change.args }
}

async function replayUnsent(tx: Executor, member_id: string, registry: Lookup) {
  const unsent = await readUnsent(tx, member_id)
  const steps = unsent.map((change) => replayable(change, registry))

  return applyAll(tx, member_id, steps)
}

async function applyFresh(tx: Executor, batch: PullBatch, registry: Lookup): Promise<TableChanges> {
  const { member_id, ready } = batch
  const pulled_steps = ready.map(({ entry, write }) => ({ write, args: entry.args }))
  const pulled = await applyAll(tx, member_id, pulled_steps)
  const pulled_ids = ready.map(({ entry }) => entry.change_id)

  await dropUnsent(tx, member_id, pulled_ids)

  const replayed = await replayUnsent(tx, member_id, registry)
  const last_seq = ready[ready.length - 1].entry.seq

  await writeCursor(tx, member_id, last_seq)

  return joinChanges(pulled, replayed)
}

function applyPage(member_id: string, ready: readonly ReadyEntry[], registry: Lookup) {
  return async (tx: Executor): Promise<TableChanges> => {
    const cursor = await readCursor(tx, member_id)
    const fresh = ready.filter(({ entry }) => entry.seq > cursor)

    if (fresh.length === 0) return NO_TABLE_CHANGES

    return applyFresh(tx, { member_id, ready: fresh }, registry)
  }
}

export async function applyPulledPage(
  store: PulledStore,
  member_id: string,
  entries: readonly PulledEntry[]
): Promise<AppliedPage> {
  const { db, registry } = store
  const { ready, blocked } = applicable(entries, registry)

  if (ready.length === 0) return { changes: NO_TABLE_CHANGES, blocked }

  const apply = applyPage(member_id, ready, registry)
  const changes = await db.transaction(apply)

  return { changes, blocked }
}
