import { computed, onScopeDispose, shallowRef } from 'vue'
import { sendLedgerRun, type LedgerPatch, type LedgerRequest } from '@/api/ledger'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { createRetryTimer } from '@/utils/retry/backoff'
import { nextRun, requestOf, type LedgerOp } from './ops'
import { addToOutbox, onOutboxChange, readOutbox, removeFromOutbox } from './storage'

type MemberOps = { member_id: string; ops: LedgerOp[] }

type Adopt = (member_id: string, patch: LedgerPatch) => void

type Commit = (member_id: string, run: LedgerOp[], patch: LedgerPatch) => void

type LedgerQueueOptions = { adopt: Adopt; refetch: () => void }

type HeldOps = ReturnType<typeof useHeldOps>

const RETRY_TRIGGERS = ['online', 'focus'] as const

async function post(request: LedgerRequest): Promise<LedgerPatch | undefined> {
  try {
    return await sendLedgerRun(request)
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

function useHeldOps() {
  const session = useSessionStore()
  const held = shallowRef<MemberOps | undefined>()

  const member_id = computed(() => session.user?.id)

  const ops = computed<LedgerOp[]>(() => {
    const member = member_id.value

    if (!member) return []
    if (held.value?.member_id === member) return held.value.ops

    return readOutbox(member)
  })

  function has(op: LedgerOp): boolean {
    return ops.value.some(({ id }) => id === op.id)
  }

  function add(member: string, op: LedgerOp): void {
    addToOutbox(member, op)
    held.value = { member_id: member, ops: [...ops.value, op] }
  }

  function remove(member: string, run: LedgerOp[]): void {
    const ids = run.map(({ id }) => id)
    const sent = new Set(ids)

    removeFromOutbox(member, sent)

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
    const stored = readOutbox(member)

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

function useSendLoop(held: HeldOps, commit: Commit) {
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
    const run = nextRun(held.ops.value)
    const request = requestOf(run)

    if (!member_id || !request) return idle()

    in_flight_send = sendRun(member_id, run, request)

    return in_flight_send
  }

  async function sendRun(member_id: string, run: LedgerOp[], request: LedgerRequest) {
    const sent_in = generation
    sending.value = true

    const patch = await post(request)

    if (patch) commit(member_id, run, patch)

    if (sent_in !== generation) return

    sending.value = false
    in_flight_send = null
    settle(patch !== undefined)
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
    if (nextRun(held.ops.value).length === 0) return Promise.resolve()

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

export function useLedgerQueue({ adopt, refetch }: LedgerQueueOptions) {
  const session = useSessionStore()
  const held = useHeldOps()
  const loop = useSendLoop(held, commit)

  const removeSignedInHandler = sessionEvents.signedIn.on(flushOnceResolved)
  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(loop.drain)
  const stopWatchingOutbox = onOutboxChange(resync)

  onScopeDispose(removeSignedInHandler)
  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)
  onScopeDispose(stopWatchingOutbox)

  flushOnceResolved()

  function flushOnceResolved(): void {
    void session.ensureResolved().then(loop.flush)
  }

  function enqueue(op: LedgerOp): void {
    const member_id = held.member_id.value

    if (!member_id || held.has(op)) return

    held.add(member_id, op)
    void loop.flush()
  }

  function commit(member_id: string, run: LedgerOp[], patch: LedgerPatch): void {
    adopt(member_id, patch)
    held.remove(member_id, run)
  }

  function reset(): void {
    held.forget()
    loop.reset()
  }

  function resync(): void {
    if (held.resync()) refetch()
  }

  return { member_id: held.member_id, ops: held.ops, in_flight: loop.in_flight, enqueue }
}
