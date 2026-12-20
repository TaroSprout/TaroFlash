import { createRetryTimer } from '@/utils/retry/backoff'
import { applyPage, fetchPage, type PullChanges } from './pull'
import type { RemotePull, RemoteSend } from './remote'
import type { RetryTarget } from './retry-policy'
import { SEND_BATCH_LIMIT, sendBatch, type SendChanges } from './send'

export const SYNC_INTERVAL_MS = 60_000

export type CurrentMember = () => string | null

export type WakeHook = (handler: () => unknown) => () => void

export type SyncEnv = { target: RetryTarget; online: () => boolean }

export type SyncChanges = SendChanges & PullChanges

export type SyncSpec = {
  remote: { send: RemoteSend; pull: RemotePull }
  current_member: CurrentMember
  wake: readonly WakeHook[]
  onHalt: (member: string) => void
  env?: SyncEnv
}

type Running = { kind: 'running'; member: string; rerun: boolean; done: Promise<void> }

type RunState = { kind: 'idle' } | Running | { kind: 'backing_off'; member: string }

type PassEnd = 'caught_up' | 'needs_update' | 'cut'

type Pass = {
  changes: SyncChanges
  remote: SyncSpec['remote']
  proceeds: (member: string) => boolean
}

type Halts = {
  record: (member: string) => void
  admits: (member: string) => boolean
  notify: (member: string) => void
}

type Backoff = { follow: (member: string) => void; fail: () => void; clear: () => void }

type Loop = { kick: () => Promise<void>; stop: () => void }

const IDLE: RunState = { kind: 'idle' }

function browserEnv(): SyncEnv {
  return { target: window, online: () => navigator.onLine }
}

async function sendAll(pass: Pass, member: string): Promise<boolean> {
  while (true) {
    if (!pass.proceeds(member)) return false

    const batch = await pass.changes.readUnsent(member, SEND_BATCH_LIMIT)

    if (batch.length === 0) return true

    if (!pass.proceeds(member)) return false

    await sendBatch(pass.changes, pass.remote.send, batch)

    if (batch.length < SEND_BATCH_LIMIT) return true
  }
}

async function pullAll(pass: Pass, member: string): Promise<PassEnd> {
  while (true) {
    if (!pass.proceeds(member)) return 'cut'

    const page = await fetchPage(pass.changes, pass.remote.pull, member)

    if (!pass.proceeds(member)) return 'cut'

    const status = await applyPage(pass.changes, member, page)

    if (status !== 'more') return status
  }
}

async function runPass(pass: Pass, member: string): Promise<PassEnd> {
  const sent = await sendAll(pass, member)

  if (!sent) return 'cut'

  return pullAll(pass, member)
}

async function drain(pass: Pass, running: Running): Promise<PassEnd> {
  let end: PassEnd

  do {
    running.rerun = false
    end = await runPass(pass, running.member)
  } while (end === 'caught_up' && running.rerun && pass.proceeds(running.member))

  return end
}

function createHalts(onHalt: (member: string) => void): Halts {
  const halted = new Set<string>()
  let notified: string | null = null

  function record(member: string): void {
    halted.add(member)
  }

  function notify(member: string): void {
    if (notified === member) return

    notified = member
    onHalt(member)
  }

  function admits(member: string): boolean {
    if (!halted.has(member)) {
      notified = null
      return true
    }

    notify(member)
    return false
  }

  return { record, admits, notify }
}

function createBackoff(timer: ReturnType<typeof createRetryTimer>): Backoff {
  let followed: string | null = null

  function follow(member: string): void {
    if (member !== followed) timer.reset()

    followed = member
    timer.cancel()
  }

  return { follow, fail: timer.schedule, clear: timer.reset }
}

function watchTriggers(kick: () => void, target: RetryTarget): () => void {
  const interval = setInterval(kick, SYNC_INTERVAL_MS)
  document.addEventListener('visibilitychange', onVisibility)
  target.addEventListener('online', kick)

  function onVisibility(): void {
    if (document.visibilityState === 'visible') kick()
  }

  return () => {
    clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibility)
    target.removeEventListener('online', kick)
  }
}

function createLoop(changes: SyncChanges, spec: SyncSpec, env: SyncEnv): Loop {
  const { current_member } = spec
  const halts = createHalts(spec.onHalt)
  const timer = createRetryTimer(() => void kick())
  const backoff = createBackoff(timer)
  const pass: Pass = { changes, remote: spec.remote, proceeds }

  let state: RunState = IDLE
  let stopped = false

  function isCurrent(member: string): boolean {
    return !stopped && current_member() === member
  }

  function proceeds(member: string): boolean {
    return isCurrent(member) && env.online()
  }

  function kick(): Promise<void> {
    if (state.kind === 'running') return rerun(state)

    const member = current_member()

    if (!env.online() || stopped || !member || !halts.admits(member)) return Promise.resolve()

    backoff.follow(member)
    return start(member)
  }

  function rerun(running: Running): Promise<void> {
    if (env.online()) running.rerun = true

    return running.done
  }

  function start(member: string): Promise<void> {
    const running: Running = { kind: 'running', member, rerun: false, done: Promise.resolve() }

    state = running
    running.done = run(running)

    return running.done
  }

  async function run(running: Running): Promise<void> {
    try {
      const end = await drain(pass, running)
      settle(running.member, end)
    } catch {
      backOff(running.member)
    }

    if (state === running) state = IDLE

    if (!isCurrent(running.member)) await kick()
  }

  function settle(member: string, end: PassEnd): void {
    if (end === 'needs_update') halts.record(member)

    if (!isCurrent(member)) return

    backoff.clear()

    if (end === 'needs_update') halts.notify(member)
  }

  function backOff(member: string): void {
    if (!isCurrent(member) || !env.online()) return

    backoff.fail()
    state = { kind: 'backing_off', member }
  }

  function stop(): void {
    stopped = true
    timer.cancel()
  }

  return { kick, stop }
}

export function startMemberSync(
  changes: SyncChanges,
  logged: WakeHook,
  spec: SyncSpec
): () => void {
  const env = spec.env ?? browserEnv()
  const loop = createLoop(changes, spec, env)
  const kick = () => loop.kick()
  const unwatch = watchTriggers(() => void loop.kick(), env.target)

  const hooks = [logged, ...spec.wake]
  const unsubscribes = hooks.map((hook) => hook(kick))

  void kick()

  return () => {
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    unwatch()
    loop.stop()
  }
}
