import {
  createMemberRunner,
  type CurrentMember,
  type KeepGoing,
  type MemberStep
} from './member-runner'
import type { RetryTarget } from './retry-policy'
import type { BatchOutcome } from './send'

export type Sender = {
  kick: () => Promise<void>
  stop: () => void
}

function keepSending(outcome: BatchOutcome): KeepGoing {
  return outcome === 'more' ? 'always' : 'if_kicked'
}

export function createSender(
  step: MemberStep<BatchOutcome>,
  current_member: CurrentMember,
  target?: RetryTarget
): Sender {
  const runner = createMemberRunner({
    current_member,
    target,
    step,
    keep_going: keepSending
  })

  return { kick: runner.kick, stop: runner.stop }
}
