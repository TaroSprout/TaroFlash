import { computed, shallowRef } from 'vue'
import { useSessionStore } from '@/stores/session'
import type { SyncOp } from './domain'
import type { Outbox } from './outbox'

type MemberQueue<Op extends SyncOp> = { member_id: string; ops: Op[]; loaded: boolean }

export type Queue<Op extends SyncOp> = ReturnType<typeof useQueue<Op>>

function idsOf<Op extends SyncOp>(ops: readonly Op[]): Set<string> {
  const ids = ops.map(({ id }) => id)

  return new Set(ids)
}

function withoutIds<Op extends SyncOp>(ops: readonly Op[], ids: ReadonlySet<string>): Op[] {
  return ops.filter(({ id }) => !ids.has(id))
}

function union<Op extends SyncOp>(stored: readonly Op[], local: readonly Op[]): Op[] {
  const stored_ids = idsOf(stored)
  const local_only = withoutIds(local, stored_ids)

  return [...stored, ...local_only]
}

function createReadGate() {
  let reading: Promise<unknown> | undefined

  function track<Result>(read: Promise<Result>): Promise<Result> {
    reading = read
    void read.finally(() => release(read))

    return read
  }

  function release(read: Promise<unknown>): void {
    if (reading === read) reading = undefined
  }

  function clear(): void {
    reading = undefined
  }

  return { pending: () => reading, track, clear }
}

export function useQueue<Op extends SyncOp>(outbox: Outbox<Op>) {
  const session = useSessionStore()
  const snapshot = shallowRef<MemberQueue<Op> | undefined>()

  const member_id = computed(() => session.user?.id)

  const current = computed(() => {
    const member = member_id.value

    return snapshot.value?.member_id === member ? snapshot.value : undefined
  })

  const ops = computed<Op[]>(() => current.value?.ops ?? [])

  const hydrating = computed(() => !!member_id.value && !current.value?.loaded)

  function has(op: Op): boolean {
    return ops.value.some(({ id }) => id === op.id)
  }

  function add(member: string, op: Op): void {
    void outbox.add(member, op)
    hold(member, [...ops.value, op])
  }

  function remove(member: string, run: readonly Op[]): void {
    const sent = idsOf(run)

    void outbox.remove(member, sent)

    if (member_id.value !== member) return

    const remaining = withoutIds(ops.value, sent)

    hold(member, remaining)
  }

  function hold(member: string, member_ops: Op[]): void {
    snapshot.value = { member_id: member, ops: member_ops, loaded: !hydrating.value }
  }

  function settle(member: string, stored: Op[]): void {
    snapshot.value = { member_id: member, ops: stored, loaded: true }
  }

  function forget(): void {
    snapshot.value = undefined
  }

  return { member_id, ops, hydrating, has, add, remove, settle, forget }
}

export function useOutboxReads<Op extends SyncOp>(queue: Queue<Op>, outbox: Outbox<Op>) {
  const gate = createReadGate()

  function ready(): Promise<unknown> | undefined {
    const pending = gate.pending()
    const member = queue.member_id.value

    if (pending) return pending
    if (!member || !queue.hydrating.value) return undefined

    const loaded = load(member)

    return gate.track(loaded)
  }

  async function load(member: string): Promise<void> {
    const stored = await outbox.read(member)

    if (queue.member_id.value !== member) return

    const merged = union(stored, queue.ops.value)

    queue.settle(member, merged)
  }

  function resync(): Promise<boolean> {
    const read = readBack()

    return gate.track(read)
  }

  async function readBack(): Promise<boolean> {
    const member = queue.member_id.value

    if (!member) return false

    const stored = await outbox.read(member)

    if (queue.member_id.value !== member) return false

    const stored_ids = idsOf(stored)
    const dropped = queue.ops.value.some(({ id }) => !stored_ids.has(id))

    queue.settle(member, stored)

    return dropped
  }

  return { ready, resync, clear: gate.clear }
}
