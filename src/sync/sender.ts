import { createRetryPolicy, type RetryTarget } from './retry-policy'
import { sendBatch, type BatchChanges, type BatchOutcome } from './send'

export type CurrentMember = () => string | null

export type Sender = {
  kick: () => Promise<void>
  stop: () => void
}

export function createSender(
  changes: BatchChanges,
  current_member: CurrentMember,
  target?: RetryTarget
): Sender {
  const policy = createRetryPolicy(retry, target)

  let last_member: string | null = null
  let running: Promise<void> | null = null
  let again = false
  let stopped = false

  function kick(): Promise<void> {
    if (running) {
      again = true
      return running
    }

    const member = current_member()

    if (stopped || !member) return Promise.resolve()

    if (member !== last_member) policy.clear()

    last_member = member
    policy.cancel()
    running = run(member)

    return running
  }

  function isCurrent(member: string): boolean {
    return !stopped && current_member() === member
  }

  async function run(member: string): Promise<void> {
    try {
      await drain(member)
      settle(member, policy.clear)
    } catch {
      settle(member, policy.fail)
    }

    running = null

    if (!isCurrent(member)) await kick()
  }

  async function drain(member: string): Promise<void> {
    const still_current = () => isCurrent(member)
    let outcome: BatchOutcome

    do {
      again = false
      outcome = await sendBatch(changes, member, still_current)
    } while (still_current() && (outcome === 'more' || again))
  }

  function settle(member: string, record: () => void): void {
    if (isCurrent(member)) record()
  }

  function retry(): void {
    void kick()
  }

  function stop(): void {
    stopped = true
    policy.stop()
  }

  return { kick, stop }
}
