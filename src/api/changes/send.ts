import { callRpc } from '@/api/rpc'
import logger from '@/utils/logger'
import { isCount, isNonEmptyString, isPlainObject } from '@shared/guards'

export type OutgoingChange = {
  change_id: string
  write_name: string
  format: number
  args: unknown
}

export type StoredChange = { change_id: string; seq: number }

function isStored(value: unknown): value is StoredChange {
  return isPlainObject(value) && isNonEmptyString(value.change_id) && isCount(value.seq, 1)
}

function parseStored(data: unknown, source: string): StoredChange[] {
  if (!Array.isArray(data) || !data.every(isStored)) {
    const message = `${source} returned a malformed result`

    logger.error(message)
    throw new Error(message)
  }

  return data.map(({ change_id, seq }) => ({ change_id, seq }))
}

export function sendChanges(changes: readonly OutgoingChange[]): Promise<StoredChange[]> {
  return callRpc('append_changes', { p_changes: changes }, parseStored)
}
