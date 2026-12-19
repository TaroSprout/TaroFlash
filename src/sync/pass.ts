import type { MemberStep } from './member-runner'
import type { PullOutcome } from './pull'
import type { BatchOutcome } from './send'

export type PassOutcome = PullOutcome

const MEMBER_CHANGED: PassOutcome = { status: 'member_changed', tables: [] }

async function sendAll(
  send: MemberStep<BatchOutcome>,
  member: string,
  still_current: () => boolean
): Promise<void> {
  let outcome: BatchOutcome

  do {
    outcome = await send(member, still_current)
  } while (outcome === 'more' && still_current())
}

export function syncPass(
  send: MemberStep<BatchOutcome>,
  pull: MemberStep<PullOutcome>
): MemberStep<PassOutcome> {
  return async (member, still_current) => {
    await sendAll(send, member, still_current)

    if (!still_current()) return MEMBER_CHANGED

    return pull(member, still_current)
  }
}
