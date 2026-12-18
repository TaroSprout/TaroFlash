import { pluck } from './pluck.js'

export async function unsentIds(changes, member_id = 'member-a') {
  const entries = await changes.readUnsent(member_id)
  return pluck(entries, 'change_id')
}

export function sentIds(send, call = 0) {
  return pluck(send.mock.calls[call][0], 'change_id')
}
