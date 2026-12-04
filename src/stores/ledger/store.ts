import { defineStore } from 'pinia'
import { computed, onScopeDispose } from 'vue'
import {
  sendLedgerRun,
  useLedgerSnapshot,
  type LedgerBase,
  type LedgerKind,
  type LedgerPatch
} from '@/api/ledger'
import { useSyncQueue } from '@/stores/outbox'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useMemberOps } from './member-ops'
import { foldLoaded, nextRun, requestOf, type LedgerOp } from './ops'
import { onOutboxChange } from './storage'

export const useLedgerStore = defineStore('ledger', () => {
  const session = useSessionStore()
  const outbox = useMemberOps()
  const queue = useSyncQueue({ entries: unsent, send })
  const snapshot = useLedgerSnapshot(() => session.user?.id, queue.in_flight)

  const visible = computed<LedgerBase>(() => foldLoaded(snapshot.base.value, outbox.ops.value))

  const removeSignedInHandler = sessionEvents.signedIn.on(flushOnceResolved)
  const removeResetHandler = sessionEvents.reset.on(outbox.forget)
  const stopWatchingOutbox = onOutboxChange(resync)

  onScopeDispose(removeSignedInHandler)
  onScopeDispose(removeResetHandler)
  onScopeDispose(stopWatchingOutbox)

  flushOnceResolved()

  function flushOnceResolved(): void {
    void session.ensureResolved().then(queue.flush)
  }

  function unsent(): LedgerOp[] {
    return nextRun(outbox.ops.value)
  }

  function enqueue(op: LedgerOp): void {
    const member_id = session.user?.id

    if (!member_id || outbox.has(op)) return

    outbox.add(member_id, op)
    queue.flush()
  }

  async function send(member_id: string, run: LedgerOp[]): Promise<void> {
    const queued = run.filter(outbox.has)
    const request = requestOf(queued)

    if (!request) return

    const patch = await sendLedgerRun(request)

    adopt(member_id, queued, patch, request.kind)
  }

  function adopt(member_id: string, run: LedgerOp[], patch: LedgerPatch, kind: LedgerKind): void {
    const ids = run.map(({ id }) => id)
    const sent = new Set(ids)

    snapshot.adopt(member_id, patch, kind)
    outbox.remove(member_id, sent)
  }

  function resync(): void {
    if (outbox.resync()) void snapshot.refetch()
  }

  return {
    ops: outbox.ops,
    visible,
    statuses: snapshot.statuses,
    in_flight: queue.in_flight,
    refresh: snapshot.refresh,
    enqueue
  }
})
