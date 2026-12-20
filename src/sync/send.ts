import type { OutgoingChange, RemoteSend } from './remote'
import type { UnsentChange } from './pending-log'

export const SEND_BATCH_LIMIT = 500

export type SendChanges = {
  readUnsent: (member_id: string, limit?: number) => Promise<UnsentChange[]>
  markSent: (change_ids: readonly string[]) => Promise<void>
}

function outgoing({ change_id, write_name, format, args }: UnsentChange): OutgoingChange {
  return { change_id, write_name, format, args }
}

export async function sendBatch(
  changes: SendChanges,
  remote: RemoteSend,
  batch: readonly UnsentChange[]
): Promise<void> {
  const payload = batch.map(outgoing)
  const stored = await remote(payload)
  const batch_ids = batch.map((change) => change.change_id)
  const sent_ids = new Set(batch_ids)
  const cleared = stored.map((entry) => entry.change_id).filter((id) => sent_ids.has(id))

  if (cleared.length === 0) throw new Error('append_changes stored none of the batch')

  await changes.markSent(cleared)
}
