import { createRetryPolicy } from './retry-policy'

export type CurrentMember = () => string | null

export type MemberStep<Outcome> = (member: string, still_current: () => boolean) => Promise<Outcome>

export type MemberRunnerSpec<Outcome> = {
  current_member: CurrentMember
  step: MemberStep<Outcome>
  keep_going: (outcome: Outcome) => boolean
  succeed?: (member: string, outcome: Outcome) => void
  accepts?: (member: string) => boolean
  online: () => boolean
}

export type MemberRunner = {
  kick: () => Promise<void>
  stop: () => void
}

type Rerun = { requested: boolean }

type Steps<Outcome> = Pick<MemberRunnerSpec<Outcome>, 'step' | 'keep_going' | 'online'> & {
  rerun: Rerun
}

const NO_RETRY_TRIGGERS: readonly string[] = []

function always(): boolean {
  return true
}

function proceeds<Outcome>(steps: Steps<Outcome>, outcome: Outcome): boolean {
  return steps.rerun.requested && steps.online() && steps.keep_going(outcome)
}

async function drain<Outcome>(
  steps: Steps<Outcome>,
  member: string,
  still_current: () => boolean
): Promise<Outcome> {
  let outcome: Outcome

  do {
    steps.rerun.requested = false
    outcome = await steps.step(member, still_current)
  } while (still_current() && proceeds(steps, outcome))

  return outcome
}

export function createMemberRunner<Outcome>(spec: MemberRunnerSpec<Outcome>): MemberRunner {
  const { current_member, online, accepts = always } = spec
  const policy = createRetryPolicy(retry, window, NO_RETRY_TRIGGERS)
  const rerun: Rerun = { requested: false }
  const steps: Steps<Outcome> = { step: spec.step, keep_going: spec.keep_going, rerun, online }

  let running: Promise<void> | null = null
  let stopped = false

  function kick(): Promise<void> {
    if (!online()) return running ?? Promise.resolve()

    if (running) {
      rerun.requested = true
      return running
    }

    const member = current_member()

    if (stopped || !member || !accepts(member)) return Promise.resolve()

    policy.follow(member)
    running = run(member)

    return running
  }

  function isCurrent(member: string): boolean {
    return !stopped && current_member() === member
  }

  function proceeds_for(member: string): boolean {
    return isCurrent(member) && online()
  }

  async function run(member: string): Promise<void> {
    try {
      const outcome = await drain(steps, member, () => proceeds_for(member))
      settle(member, () => succeed(member, outcome))
    } catch {
      settle(member, backOff)
    }

    running = null

    if (!isCurrent(member)) await kick()
  }

  function settle(member: string, record: () => void): void {
    if (isCurrent(member)) record()
  }

  function succeed(member: string, outcome: Outcome): void {
    policy.clear()
    spec.succeed?.(member, outcome)
  }

  function backOff(): void {
    if (online()) policy.fail()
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
