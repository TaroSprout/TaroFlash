import type { MemberStep } from './member-runner'
import type { OutgoingChange, RemoteSend } from './remote'
import type { UnsentChange } from './pending-log'

export const SEND_BATCH_LIMIT = 500

export type BatchOutcome = 'empty' | 'drained' | 'more'

export type BatchChanges = {
  readUnsent: (member_id: string, limit?: number) => Promise<UnsentChange[]>
  markSent: (change_ids: readonly string[]) => Promise<void>
}

function outgoing({ change_id, write_name, format, args }: UnsentChange): OutgoingChange {
  return { change_id, write_name, format, args }
}

async function deliver(changes: BatchChanges, remote: RemoteSend, batch: readonly UnsentChange[]) {
  const payload = batch.map(outgoing)
  const stored = await remote(payload)
  const batch_ids = batch.map((change) => change.change_id)
  const sent_ids = new Set(batch_ids)
  const cleared = stored.map((entry) => entry.change_id).filter((id) => sent_ids.has(id))

  if (cleared.length === 0) throw new Error('append_changes stored none of the batch')

  await changes.markSent(cleared)
}

export function sendBatch(changes: BatchChanges, remote: RemoteSend): MemberStep<BatchOutcome> {
  return async (member_id, still_current) => {
    const batch = await changes.readUnsent(member_id, SEND_BATCH_LIMIT)

    if (batch.length === 0 || !still_current()) return 'empty'

    await deliver(changes, remote, batch)

    if (batch.length === SEND_BATCH_LIMIT) return 'more'

    return 'drained'
  }
}
