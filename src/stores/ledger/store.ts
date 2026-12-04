import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useLedgerSnapshot, type LedgerBase, type LedgerPatch } from '@/api/ledger'
import { foldLoaded } from './ops'
import { useLedgerQueue } from './queue'

export const useLedgerStore = defineStore('ledger', () => {
  const queue = useLedgerQueue({ adopt, refetch })
  const snapshot = useLedgerSnapshot(queue.member_id, queue.in_flight)

  const visible = computed<LedgerBase>(() => foldLoaded(snapshot.base.value, queue.ops.value))

  function adopt(member_id: string, patch: LedgerPatch): void {
    snapshot.adopt(member_id, patch)
  }

  function refetch(): void {
    void snapshot.refetch()
  }

  return {
    ops: queue.ops,
    visible,
    statuses: snapshot.statuses,
    in_flight: queue.in_flight,
    refresh: snapshot.refresh,
    enqueue: queue.enqueue
  }
})
