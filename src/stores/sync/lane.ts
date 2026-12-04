import { computed, onScopeDispose, shallowRef } from 'vue'
import { createEventHook } from '@/utils/event-hook'
import { createRetryTimer } from '@/utils/retry/backoff'
import type { DeviceStorage } from './device-storage'
import type { SyncDomain, SyncLane, SyncOp, SyncSent } from './domain'
import { useQueue, useOutboxReads, type Queue } from './queue'
import { createOutbox } from './outbox'

type Deliver<Op extends SyncOp> = (member_id: string, pending: readonly Op[]) => Promise<boolean>

type Send<Op extends SyncOp, Reply> = SyncDomain<Op, unknown, Reply>['send']

type Ready = () => Promise<unknown> | undefined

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

function useSendLoop<Op extends SyncOp>(queue: Queue<Op>, ready: Ready, deliver: Deliver<Op>) {
  const retry = useRetryPolicy(flush)
  const waiters = createWaiters()
  const sending = shallowRef(false)

  let generation = 0
  let in_flight_send: Promise<void> | null = null

  const in_doubt = computed(() => retry.failed.value && queue.ops.value.length > 0)

  function in_flight(): boolean {
    return sending.value || in_doubt.value || queue.hydrating.value
  }

  function flush(): Promise<void> {
    retry.cancel()

    const reading = ready()

    if (reading) return reading.then(flush)
    if (in_flight_send) return in_flight_send

    const member_id = queue.member_id.value
    const pending = queue.ops.value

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
    const reading = ready()

    if (reading) return reading.then(drain)
    if (queue.ops.value.length === 0) return Promise.resolve()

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

export function createLane<Op extends SyncOp, State, Reply>(
  domain: SyncDomain<Op, State, Reply>,
  device: DeviceStorage
) {
  const outbox = createOutbox(domain.name, domain.parse, device)
  const queue = useQueue(outbox)
  const reads = useOutboxReads(queue, outbox)
  const loop = useSendLoop(queue, reads.ready, deliver)
  const resynced = createEventHook()

  const lane: SyncLane<Op, State> = {
    member_id: queue.member_id,
    ops: queue.ops,
    in_flight: loop.in_flight,
    save,
    fold,
    resynced
  }

  function save(op: Op): Promise<void> {
    const member_id = queue.member_id.value

    if (!member_id || queue.has(op)) return Promise.resolve()

    const stored = queue.add(member_id, op)

    void loop.flush()

    return stored
  }

  async function deliver(member_id: string, pending: readonly Op[]): Promise<boolean> {
    const sent = await post(domain.send, pending)

    if (!sent) return false

    domain.adopt(member_id, sent.reply)
    queue.remove(member_id, sent.run)

    return true
  }

  function fold(base: State): State {
    return queue.ops.value.reduce(domain.apply, base)
  }

  function reset(): void {
    queue.forget()
    reads.clear()
    loop.reset()
  }

  async function resync(): Promise<void> {
    const dropped = await reads.resync()

    if (dropped) await resynced.emit()
  }

  return { lane, owns: outbox.owns, flush: loop.flush, drain: loop.drain, reset, resync }
}
