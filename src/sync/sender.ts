import { createMemberRunner, type CurrentMember, type KeepGoing } from './member-runner'
import type { RetryTarget } from './retry-policy'
import { sendBatch, type BatchChanges, type BatchOutcome } from './send'

export type Sender = {
  kick: () => Promise<void>
  stop: () => void
}

function keepSending(outcome: BatchOutcome): KeepGoing {
  return outcome === 'more' ? 'always' : 'if_kicked'
}

export function createSender(
  changes: BatchChanges,
  current_member: CurrentMember,
  target?: RetryTarget
): Sender {
  const runner = createMemberRunner({
    current_member,
    target,
    step: (member, still_current) => sendBatch(changes, member, still_current),
    keep_going: keepSending
  })

  return { kick: runner.kick, stop: runner.stop }
}
