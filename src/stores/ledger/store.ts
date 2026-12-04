import { defineStore } from 'pinia'
import { computed, onScopeDispose } from 'vue'
import { useLedgerSnapshot, type LedgerBase, type LedgerPatch } from '@/api/ledger'
import { useSyncEngine } from '@/stores/sync'
import { ledgerDomain } from './domain'
import { foldLoaded } from './ops'

export const useLedgerStore = defineStore('ledger', () => {
  const engine = useSyncEngine()
  const domain = ledgerDomain(adopt)
  const lane = engine.register(domain)
  const snapshot = useLedgerSnapshot(lane.member_id, lane.in_flight)

  const visible = computed<LedgerBase>(() => foldLoaded(snapshot.base.value, lane.fold))

  const removeResyncedHandler = lane.resynced.on(refetch)

  onScopeDispose(removeResyncedHandler)

  function adopt(member_id: string, patch: LedgerPatch): void {
    snapshot.adopt(member_id, patch)
  }

  function refetch(): void {
    void snapshot.refetch()
  }

  return {
    ops: lane.ops,
    visible,
    statuses: snapshot.statuses,
    in_flight: lane.in_flight,
    refresh: snapshot.refresh,
    enqueue: lane.save
  }
})
