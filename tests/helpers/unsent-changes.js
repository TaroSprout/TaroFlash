import { readUnsent } from '@/sync/unsent'
import { pluck } from './pluck.js'

export async function unsentIds(db, member_id = 'member-a') {
  const entries = await readUnsent(db, member_id)
  return pluck(entries, 'change_id')
}

export async function lastUnsentId(db, member_id = 'member-a') {
  const ids = await unsentIds(db, member_id)
  return ids.at(-1)
}

export function sentIds(send, call = 0) {
  return pluck(send.mock.calls[call][0], 'change_id')
}
