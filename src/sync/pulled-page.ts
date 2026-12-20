import { eq } from 'drizzle-orm'
import {
  driverError,
  typedQueries,
  type Database,
  type Executor,
  type TypedQueries
} from '@/platform/database'
import type { WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { rewindPending, type Rewinder } from './rewind'
import {
  NO_TABLE_CHANGES,
  type ChangeRecorder,
  type RecordedTx,
  type TableChanges
} from './table-changes'
import { syncCursors } from './tables/sync-cursors'
import { journaled } from './undo-journal'
import { readPending, settlePulled, type UnsentChange } from './unsent'
import type { ReplayableWrite } from './write'

type Lookup = Pick<WriteRegistry, 'find'>

export type PulledStore = {
  db: Database
  registry: Lookup
  recorder: ChangeRecorder
  rewinder: Rewinder
}

type ReadyEntry = { entry: PulledEntry; write: ReplayableWrite }

type ApplyStep = { write: ReplayableWrite; args: unknown }

type ReplayStep = ApplyStep & { change_id: string }

type Applicable = { ready: ReadyEntry[]; blocked: boolean }

type PullBatch = { member_id: string; ready: ReadyEntry[] }

type PageTx = { tx: Executor; recorded: RecordedTx }

type PageStore = Pick<PulledStore, 'registry' | 'rewinder'>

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

async function applyAll(queries: TypedQueries, member_id: string, steps: readonly ApplyStep[]) {
  for (const { write, args } of steps) await write.apply(queries, args, member_id)
}

function replayable(change: UnsentChange, registry: Lookup): ReplayStep {
  const lookup = registry.find(change.write_name, change.format)

  if (lookup.status !== 'found') throw new Error(`pending write ${change.write_name} is not known`)

  return { write: lookup.write, args: change.args, change_id: change.change_id }
}

async function replayAll(page_tx: PageTx, member_id: string, steps: readonly ReplayStep[]) {
  const { tx, recorded } = page_tx

  for (const { write, args, change_id } of steps) {
    const apply = () => write.apply(recorded.queries, args, member_id)

    await journaled(tx, change_id, apply)
  }
}

async function replayPending(page_tx: PageTx, member_id: string, registry: Lookup) {
  const pending = await readPending(page_tx.tx, member_id)
  const steps = pending.map((change) => replayable(change, registry))

  await replayAll(page_tx, member_id, steps)
}

async function applyFresh(page_tx: PageTx, batch: PullBatch, store: PageStore) {
  const { tx, recorded } = page_tx
  const { member_id, ready } = batch
  const pulled_steps = ready.map(({ entry, write }) => ({ write, args: entry.args }))
  const pulled_ids = ready.map(({ entry }) => entry.change_id)

  await rewindPending(page_tx, member_id, store.rewinder)
  await applyAll(recorded.queries, member_id, pulled_steps)
  await settlePulled(tx, member_id, pulled_ids)
  await replayPending(page_tx, member_id, store.registry)

  const last_seq = ready[ready.length - 1].entry.seq

  await writeCursor(tx, member_id, last_seq)
}

function applyPage(member_id: string, ready: readonly ReadyEntry[], store: PulledStore) {
  const { recorder } = store

  return async (tx: Executor): Promise<TableChanges> => {
    const cursor = await readCursor(tx, member_id)
    const fresh = ready.filter(({ entry }) => entry.seq > cursor)

    if (fresh.length === 0) return NO_TABLE_CHANGES

    const recorded = recorder.open(tx)
    const page_tx = { tx, recorded }

    await applyFresh(page_tx, { member_id, ready: fresh }, store)

    return recorded.changes()
  }
}

export async function applyPulledPage(
  store: PulledStore,
  member_id: string,
  entries: readonly PulledEntry[]
): Promise<AppliedPage> {
  const { ready, blocked } = applicable(entries, store.registry)

  if (ready.length === 0) return { changes: NO_TABLE_CHANGES, blocked }

  const apply = applyPage(member_id, ready, store)
  const changes = await store.db.transaction(apply)

  return { changes, blocked }
}
