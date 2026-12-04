import { computed, onScopeDispose, shallowRef } from 'vue'
import { useSessionStore } from '@/stores/session'
import { createEventHook } from '@/utils/event-hook'
import { createRetryTimer } from '@/utils/retry/backoff'
import type { SyncDomain, SyncLane, SyncOp, SyncSent } from './domain'
import { createOutbox, type Outbox } from './storage'

type MemberOps<Op extends SyncOp> = { member_id: string; ops: Op[] }

type Deliver<Op extends SyncOp> = (member_id: string, pending: readonly Op[]) => Promise<boolean>

type Send<Op extends SyncOp, Reply> = SyncDomain<Op, unknown, Reply>['send']

type HeldOps<Op extends SyncOp> = ReturnType<typeof useHeldOps<Op>>

export type LaneControls = Omit<ReturnType<typeof createLane<SyncOp, unknown, unknown>>, 'lane'>

const RETRY_TRIGGERS = ['online', 'focus'] as const

async function post<Op extends SyncOp, Reply>(
  send: Send<Op, Reply>,
  pending: readonly Op[]
): Promise<SyncSent<Op, Reply> | undefined> {
  try {
    return await send(pending)
  } catch {
    return undefined
  }
}

function createWaiters() {
  let waiting: Array<() => void> = []

  function wait(): Promise<void> {
    return new Promise((resolve) => waiting.push(resolve))
  }

  function release(): void {
    const released = waiting
    waiting = []

    for (const resolve of released) resolve()
  }

  return { wait, release }
}

function useHeldOps<Op extends SyncOp>(outbox: Outbox<Op>) {
  const session = useSessionStore()
  const held = shallowRef<MemberOps<Op> | undefined>()

  const member_id = computed(() => session.user?.id)

  const ops = computed<Op[]>(() => {
    const member = member_id.value

    if (!member) return []
    if (held.value?.member_id === member) return held.value.ops

    return outbox.read(member)
  })

  function has(op: Op): boolean {
    return ops.value.some(({ id }) => id === op.id)
  }

  function add(member: string, op: Op): void {
    outbox.add(member, op)
    held.value = { member_id: member, ops: [...ops.value, op] }
  }

  function remove(member: string, run: readonly Op[]): void {
    const ids = run.map(({ id }) => id)
    const sent = new Set(ids)

    outbox.remove(member, sent)

    if (member_id.value !== member) return

    held.value = { member_id: member, ops: ops.value.filter(({ id }) => !sent.has(id)) }
  }

  function forget(): void {
    held.value = undefined
  }

  function resync(): boolean {
    const member = member_id.value

    if (!member) return false

    const before = ops.value
    const stored = outbox.read(member)

    held.value = { member_id: member, ops: stored }

    return before.some((op) => !stored.some(({ id }) => id === op.id))
  }

  return { member_id, ops, has, add, remove, forget, resync }
}

function useRetryPolicy(retry: () => void) {
  const timer = createRetryTimer(retry)
  const failed = shallowRef(false)

  for (const trigger of RETRY_TRIGGERS) window.addEventListener(trigger, retryNow)

  onScopeDispose(stopListening)

  function fail(): void {
    failed.value = true
    timer.schedule()
  }

  function clear(): void {
    failed.value = false
    timer.reset()
  }

  function retryNow(): void {
    if (failed.value) retry()
  }

  function stopListening(): void {
    for (const trigger of RETRY_TRIGGERS) window.removeEventListener(trigger, retryNow)
  }

  return { failed, fail, clear, cancel: timer.cancel }
}

function useSendLoop<Op extends SyncOp>(held: HeldOps<Op>, deliver: Deliver<Op>) {
  const retry = useRetryPolicy(flush)
  const waiters = createWaiters()
  const sending = shallowRef(false)

  let generation = 0
  let in_flight_send: Promise<void> | null = null

  const in_doubt = computed(() => retry.failed.value && held.ops.value.length > 0)

  function in_flight(): boolean {
    return sending.value || in_doubt.value
  }

  function flush(): Promise<void> {
    retry.cancel()

    if (in_flight_send) return in_flight_send

    const member_id = held.member_id.value
    const pending = held.ops.value

    if (!member_id || pending.length === 0) return idle()

    in_flight_send = sendRun(member_id, pending)

    return in_flight_send
  }

  async function sendRun(member_id: string, pending: readonly Op[]) {
    const sent_in = generation
    sending.value = true

    const delivered = await deliver(member_id, pending)

    if (sent_in !== generation) return

    sending.value = false
    in_flight_send = null
    settle(delivered)
  }

  function settle(sent: boolean): void {
    if (!sent) return stall()

    retry.clear()
    void flush()
  }

  function stall(): void {
    retry.fail()
    waiters.release()
  }

  function idle(): Promise<void> {
    waiters.release()

    return Promise.resolve()
  }

  function drain(): Promise<void> {
    if (held.ops.value.length === 0) return Promise.resolve()

    const drained = waiters.wait()
    void flush()

    return drained
  }

  function reset(): void {
    generation++
    in_flight_send = null
    sending.value = false
    retry.clear()
    waiters.release()
  }

  return { in_flight, flush, drain, reset }
}

export function createLane<Op extends SyncOp, State, Reply>(domain: SyncDomain<Op, State, Reply>) {
  const outbox = createOutbox(domain.name, domain.parse)
  const held = useHeldOps(outbox)
  const loop = useSendLoop(held, deliver)
  const resynced = createEventHook()

  const lane: SyncLane<Op, State> = {
    member_id: held.member_id,
    ops: held.ops,
    in_flight: loop.in_flight,
    save,
    fold,
    resynced
  }

  function save(op: Op): void {
    const member_id = held.member_id.value

    if (!member_id || held.has(op)) return

    held.add(member_id, op)
    void loop.flush()
  }

  async function deliver(member_id: string, pending: readonly Op[]): Promise<boolean> {
    const sent = await post(domain.send, pending)

    if (!sent) return false

    domain.adopt(member_id, sent.reply)
    held.remove(member_id, sent.run)

    return true
  }

  function fold(base: State): State {
    return held.ops.value.reduce(domain.apply, base)
  }

  function reset(): void {
    held.forget()
    loop.reset()
  }

  function resync(): void {
    if (held.resync()) void resynced.emit()
  }

  return { lane, owns: outbox.owns, flush: loop.flush, drain: loop.drain, reset, resync }
}
