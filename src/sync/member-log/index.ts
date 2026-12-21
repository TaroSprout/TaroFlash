import type { Database, Executor } from '@/platform/database'
import type { ChangeCapture } from '../change-capture'
import type { WriteRegistry } from '../registry'
import type { PulledEntry } from '../remote'
import { journaledApply, type Change } from './changes'
import { readCursor } from './cursor'
import { appendUnsent, markSent, readUnsent, type UnsentChange } from './entries'
import { pageApplier, type AppliedPage } from './page'
import { restoresFor } from './restore'

export type { UnsentChange } from './entries'

export type MemberLog = {
  record: <Args>(tx: Executor, member_id: string, change: Change<Args>) => Promise<void>
  unsent: (member_id: string, limit?: number) => Promise<UnsentChange[]>
  markSent: (change_ids: readonly string[]) => Promise<void>
  cursor: (member_id: string) => Promise<number>
  applyPage: (member_id: string, entries: readonly PulledEntry[]) => Promise<AppliedPage>
}

type MemberLogParts = {
  capture: Pick<ChangeCapture, 'change' | 'journaled' | 'shapes'>
  registry: WriteRegistry
}

function recorder(capture: Pick<ChangeCapture, 'journaled'>): MemberLog['record'] {
  const applyJournaled = journaledApply(capture)

  return async (tx, member_id, change) => {
    const change_id = await appendUnsent(tx, member_id, change)

    await applyJournaled(tx, member_id, { ...change, change_id })
  }
}

export function createMemberLog(db: Database, { capture, registry }: MemberLogParts): MemberLog {
  const restores = restoresFor(capture.shapes)

  return {
    record: recorder(capture),
    unsent: (member_id, limit) => readUnsent(db, member_id, limit),
    markSent: (change_ids) => markSent(db, change_ids),
    cursor: (member_id) => readCursor(db, member_id),
    applyPage: pageApplier({ capture, registry, restores })
  }
}
