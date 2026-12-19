import { createMemberRunner, type CurrentMember, type MemberStep } from './member-runner'
import type { PassOutcome } from './pass'
import type { RetryTarget } from './retry-policy'
import { watchSyncTriggers } from './sync-triggers'

export type SyncEnv = { target: RetryTarget; online: () => boolean }

export type SyncLoopOptions = { onHalt: (member: string) => void; env?: SyncEnv }

export type SyncLoop = {
  kick: () => Promise<void>
  stop: () => void
}

function browserEnv(): SyncEnv {
  return { target: window, online: () => navigator.onLine }
}

function mayRerun(outcome: PassOutcome): boolean {
  return outcome.status === 'caught_up'
}

export function createSyncLoop(
  step: MemberStep<PassOutcome>,
  current_member: CurrentMember,
  options: SyncLoopOptions
): SyncLoop {
  const { onHalt, env = browserEnv() } = options
  const halted = new Set<string>()
  let notified: string | null = null

  const runner = createMemberRunner({
    current_member,
    step: recordingHalts,
    keep_going: mayRerun,
    succeed: notifyIfOutdated,
    accepts,
    online: env.online
  })

  const unwatch = watchSyncTriggers(kickSoon, env.target)

  async function recordingHalts(
    member: string,
    still_current: () => boolean
  ): Promise<PassOutcome> {
    const outcome = await step(member, still_current)

    if (outcome.status === 'needs_update') halted.add(member)

    return outcome
  }

  function notifyIfOutdated(member: string, outcome: PassOutcome): void {
    if (outcome.status === 'needs_update') notify(member)
  }

  function accepts(member: string): boolean {
    if (!halted.has(member)) {
      notified = null
      return true
    }

    notify(member)
    return false
  }

  function notify(member: string): void {
    if (notified === member) return

    notified = member
    onHalt(member)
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
