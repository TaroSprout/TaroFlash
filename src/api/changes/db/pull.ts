import { callRpc } from '@/api/rpc'
import logger from '@/utils/logger'
import { isCount, isNonEmptyString, isPlainObject } from '@shared/guards'
import type { OutgoingChange } from './send'

export type ChangeEntry = OutgoingChange & { seq: number; recorded_at: string }

export type ChangePage = { entries: ChangeEntry[]; has_more: boolean }

function isEntry(value: unknown): value is ChangeEntry {
  return (
    isPlainObject(value) &&
    isCount(value.seq, 1) &&
    isNonEmptyString(value.change_id) &&
    isNonEmptyString(value.write_name) &&
    Number.isInteger(value.format) &&
    'args' in value &&
    isNonEmptyString(value.recorded_at)
  )
}

function isPage(value: unknown): value is ChangePage {
  return (
    isPlainObject(value) &&
    typeof value.has_more === 'boolean' &&
    Array.isArray(value.entries) &&
    value.entries.every(isEntry)
  )
}

function parsePage(data: unknown, source: string): ChangePage {
  if (!isPage(data)) {
    const message = `${source} returned a malformed result`

    logger.error(message)
    throw new Error(message)
  }

  return { entries: data.entries, has_more: data.has_more }
}

export function pullChanges(after: number, limit: number): Promise<ChangePage> {
  return callRpc('changes_since', { p_after: after, p_limit: limit }, parsePage)
}
