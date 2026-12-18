import { sendChanges, type OutgoingChange } from '@/api/changes'
import type { Changes } from './changes'
import type { UnsentChange } from './unsent'

export const SEND_BATCH_LIMIT = 500

export type BatchOutcome = 'empty' | 'drained' | 'more'

export type BatchChanges = Pick<Changes, 'readUnsent' | 'removeSent'>

function outgoing({ change_id, write_name, format, args }: UnsentChange): OutgoingChange {
  return { change_id, write_name, format, args }
}

async function deliver(changes: BatchChanges, batch: readonly UnsentChange[]) {
  const payload = batch.map(outgoing)
  const stored = await sendChanges(payload)
  const batch_ids = batch.map((change) => change.change_id)
  const sent_ids = new Set(batch_ids)
  const cleared = stored.map((entry) => entry.change_id).filter((id) => sent_ids.has(id))

  if (cleared.length === 0) throw new Error('append_changes stored none of the batch')

  await changes.removeSent(cleared)
}

export async function sendBatch(
  changes: BatchChanges,
  member_id: string,
  still_current: () => boolean
): Promise<BatchOutcome> {
  const batch = await changes.readUnsent(member_id, SEND_BATCH_LIMIT)

  if (batch.length === 0 || !still_current()) return 'empty'

  await deliver(changes, batch)

  if (batch.length === SEND_BATCH_LIMIT) return 'more'

  return 'drained'
}
