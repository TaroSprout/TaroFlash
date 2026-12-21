import type { ChangeTx } from '../change-transaction'
import type { WriteRegistry } from '../registry'
import type { OutgoingChange } from '../remote'
import type { ReplayableWrite } from '../write'
import { journaled } from './journal'

export type Change<Args = unknown> = { write: ReplayableWrite<Args>; args: Args }

export type LoggedChange<Args = unknown> = Change<Args> & { change_id: string }

export function resolveChange(entry: OutgoingChange, registry: WriteRegistry): LoggedChange | null {
  const lookup = registry.find(entry.write_name, entry.format)

  if (lookup.status !== 'found') return null

  return { write: lookup.write, args: entry.args, change_id: entry.change_id }
}

export function applyChange<Args>(
  tx: ChangeTx,
  member_id: string,
  { write, args }: Change<Args>
): Promise<void> {
  return write.apply(tx.queries, args, member_id)
}

export function applyJournaled<Args>(
  tx: ChangeTx,
  member_id: string,
  change: LoggedChange<Args>
): Promise<void> {
  const apply = () => applyChange(tx, member_id, change)

  return journaled(tx.raw, change.change_id, apply)
}
