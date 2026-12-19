import logger from '@/utils/logger'
import type { PullOutcome } from './pull'
import { watchPullTriggers } from './pull-triggers'
import { createMemberRunner, type CurrentMember, type KeepGoing } from './member-runner'
import type { RetryTarget } from './retry-policy'

export type PullSource = {
  pull: (member_id: string, still_current: () => boolean) => Promise<PullOutcome>
}

export type PullerEnv = { target: RetryTarget; online: () => boolean }

export type Puller = {
  kick: () => Promise<void>
  stop: () => void
}

function browserEnv(): PullerEnv {
  return { target: window, online: () => navigator.onLine }
}

function keepPulling(outcome: PullOutcome): KeepGoing {
  return outcome.status === 'caught_up' ? 'if_kicked' : 'never'
}

export function createPuller(
  source: PullSource,
  current_member: CurrentMember,
  env: PullerEnv = browserEnv()
): Puller {
  let halted_member: string | null = null

  const runner = createMemberRunner({
    current_member,
    step: (member, still_current) => source.pull(member, still_current),
    keep_going: keepPulling,
    succeed: haltIfOutdated,
    accepts: (member) => member !== halted_member,
    online: env.online,
    target: env.target
  })

  const unwatch = watchPullTriggers(kickSoon, runner, env.target)

  function haltIfOutdated(member: string, outcome: PullOutcome): void {
    if (outcome.status !== 'needs_update') return

    halted_member = member
    logger.warn('Pull stopped: change log has entries newer than this app understands')
  }

  function kickSoon(): void {
    void runner.kick()
  }

  function stop(): void {
    unwatch()
    runner.stop()
  }

  return { kick: runner.kick, stop }
}
