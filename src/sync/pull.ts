import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { MemberStep } from './member-runner'
import type { PulledEntry, PulledPage, RemotePull } from './remote'

export const PULL_PAGE_LIMIT = 500

type PullStatus = 'caught_up' | 'needs_update' | 'member_changed'

export type PullOutcome = { status: PullStatus; tables: SQLiteTable[] }

export type PulledTables = { tables: readonly SQLiteTable[]; blocked: boolean }

export type PullChanges = {
  readCursor: (member_id: string) => Promise<number>
  applyPulledPage: (member_id: string, entries: readonly PulledEntry[]) => Promise<PulledTables>
}

type PageResult = { tables: readonly SQLiteTable[]; status: PullStatus | 'more' }

type PullTarget = {
  changes: PullChanges
  remote: RemotePull
  member_id: string
  still_current: () => boolean
}

const MEMBER_CHANGED: PageResult = { tables: [], status: 'member_changed' }

function pageStatus(page: PulledPage, applied: PulledTables): PageResult['status'] {
  if (applied.blocked) return 'needs_update'

  if (!page.has_more || page.entries.length === 0) return 'caught_up'

  return 'more'
}

async function pullPage(target: PullTarget): Promise<PageResult> {
  const { changes, remote, member_id, still_current } = target

  if (!still_current()) return MEMBER_CHANGED

  const after = await changes.readCursor(member_id)
  const page = await remote(after, PULL_PAGE_LIMIT)

  if (!still_current()) return MEMBER_CHANGED

  const applied = await changes.applyPulledPage(member_id, page.entries)
  const status = pageStatus(page, applied)

  return { tables: applied.tables, status }
}

async function pullAll(target: PullTarget): Promise<PullOutcome> {
  const touched = new Set<SQLiteTable>()

  while (true) {
    const { tables, status } = await pullPage(target)

    for (const table of tables) touched.add(table)

    if (status !== 'more') return { status, tables: [...touched] }
  }
}

export function pullMember(changes: PullChanges, remote: RemotePull): MemberStep<PullOutcome> {
  return (member_id, still_current) => pullAll({ changes, remote, member_id, still_current })
}
