import { eq } from 'drizzle-orm'
import { pullChanges, type ChangeEntry, type ChangePage } from '@/api/changes'
import { driverError, typedQueries, type Database, type Executor } from '@/platform/database'
import type { WriteRegistry } from './registry'
import { syncCursors } from './tables/sync-cursors'
import { dropUnsent, readUnsent, type UnsentChange } from './unsent'
import type { Write } from './write'

export const PULL_PAGE_LIMIT = 500

type PullStatus = 'caught_up' | 'needs_update' | 'member_changed'

export type PullOutcome = { status: PullStatus; tables: string[] }

type Lookup = Pick<WriteRegistry, 'find'>

type ReadyEntry = { entry: ChangeEntry; write: Write<unknown> }

type ApplyStep = { write: Write<unknown>; args: unknown }

type Applicable = { ready: ReadyEntry[]; blocked: boolean }

type PullBatch = { member_id: string; ready: ReadyEntry[] }

type PageResult = { tables: string[]; status: PullStatus | 'more' }

export type PullSteps = {
  registry: Lookup
  onPageApplied: (tables: readonly string[]) => void
  still_current: () => boolean
}

const MEMBER_CHANGED: PageResult = { tables: [], status: 'member_changed' }

async function readCursor(db: Executor, member_id: string): Promise<number> {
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

function applicable(entries: readonly ChangeEntry[], registry: Lookup): Applicable {
  const ready: ReadyEntry[] = []

  for (const entry of entries) {
    const lookup = registry.find(entry.write_name, entry.format)

    if (lookup.status !== 'found') return { ready, blocked: true }

    ready.push({ entry, write: lookup.write })
  }

  return { ready, blocked: false }
}

async function applyAll(tx: Executor, member_id: string, steps: readonly ApplyStep[]) {
  const touched: string[] = []

  for (const { write, args } of steps) {
    const tables = await write.apply(tx, args, member_id)

    touched.push(...tables)
  }

  return touched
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

async function applyFresh(tx: Executor, batch: PullBatch, registry: Lookup): Promise<string[]> {
  const { member_id, ready } = batch
  const pulled_steps = ready.map(({ entry, write }) => ({ write, args: entry.args }))
  const pulled = await applyAll(tx, member_id, pulled_steps)
  const pulled_ids = ready.map(({ entry }) => entry.change_id)

  await dropUnsent(tx, member_id, pulled_ids)

  const replayed = await replayUnsent(tx, member_id, registry)
  const last_seq = ready[ready.length - 1].entry.seq

  await writeCursor(tx, member_id, last_seq)

  return [...new Set([...pulled, ...replayed])]
}

function applyPage(member_id: string, ready: readonly ReadyEntry[], registry: Lookup) {
  return async (tx: Executor): Promise<string[]> => {
    const cursor = await readCursor(tx, member_id)
    const fresh = ready.filter(({ entry }) => entry.seq > cursor)

    if (fresh.length === 0) return []

    return applyFresh(tx, { member_id, ready: fresh }, registry)
  }
}

async function applyReady(db: Database, steps: PullSteps, batch: PullBatch) {
  const { member_id, ready } = batch

  if (ready.length === 0) return []

  const apply = applyPage(member_id, ready, steps.registry)
  const tables = await db.transaction(apply)

  steps.onPageApplied(tables)

  return tables
}

function pageStatus(page: ChangePage, found: Applicable): PageResult['status'] {
  if (found.blocked) return 'needs_update'

  if (!page.has_more || page.entries.length === 0) return 'caught_up'

  return 'more'
}

async function pullPage(db: Database, member_id: string, steps: PullSteps): Promise<PageResult> {
  if (!steps.still_current()) return MEMBER_CHANGED

  const after = await readCursor(db, member_id)
  const page = await pullChanges(after, PULL_PAGE_LIMIT)

  if (!steps.still_current()) return MEMBER_CHANGED

  const found = applicable(page.entries, steps.registry)
  const batch = { member_id, ready: found.ready }
  const tables = await applyReady(db, steps, batch)
  const status = pageStatus(page, found)

  return { tables, status }
}

export async function pullMember(
  db: Database,
  member_id: string,
  steps: PullSteps
): Promise<PullOutcome> {
  const touched = new Set<string>()

  while (true) {
    const { tables, status } = await pullPage(db, member_id, steps)

    for (const table of tables) touched.add(table)

    if (status !== 'more') return { status, tables: [...touched] }
  }
}
