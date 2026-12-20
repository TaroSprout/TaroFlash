import type { PulledEntry, PulledPage, RemotePull } from './remote'

export const PULL_PAGE_LIMIT = 500

export type PageStatus = 'caught_up' | 'needs_update' | 'more'

export type PullChanges = {
  readCursor: (member_id: string) => Promise<number>
  applyPulledPage: (
    member_id: string,
    entries: readonly PulledEntry[]
  ) => Promise<{ blocked: boolean }>
}

export async function fetchPage(
  changes: PullChanges,
  remote: RemotePull,
  member_id: string
): Promise<PulledPage> {
  const after = await changes.readCursor(member_id)

  return remote(after, PULL_PAGE_LIMIT)
}

export async function applyPage(
  changes: PullChanges,
  member_id: string,
  page: PulledPage
): Promise<PageStatus> {
  const applied = await changes.applyPulledPage(member_id, page.entries)

  if (applied.blocked) return 'needs_update'

  if (!page.has_more || page.entries.length === 0) return 'caught_up'

  return 'more'
}
