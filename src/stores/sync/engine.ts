import { defineStore } from 'pinia'
import { effectScope, onScopeDispose } from 'vue'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { webStorage } from './device-storage'
import type { SyncDomain, SyncLane, SyncOp } from './domain'
import { createLane, type LaneControls } from './lane'

type Registered = { controls: LaneControls; lane: unknown }

export const useSyncEngine = defineStore('sync', () => {
  const session = useSessionStore()
  const lane_scope = effectScope()
  const lanes = new Map<string, Registered>()
  const device = webStorage

  const removeSignedInHandler = sessionEvents.signedIn.on(flushAllOnceResolved)
  const removeResetHandler = sessionEvents.reset.on(resetAll)
  const removeSigningOutHandler = sessionEvents.signingOut.on(drainAll)
  const stopWatchingOutbox = device.watch(resync)

  onScopeDispose(removeSignedInHandler)
  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)
  onScopeDispose(stopWatchingOutbox)

  function register<Op extends SyncOp, State, Reply>(
    domain: SyncDomain<Op, State, Reply>
  ): SyncLane<Op, State> {
    const existing = lanes.get(domain.name)

    if (existing) return existing.lane as SyncLane<Op, State>

    const created = lane_scope.run(() => createLane(domain, device))

    if (!created) throw new Error(`sync engine disposed before registering ${domain.name}`)

    lanes.set(domain.name, { controls: created, lane: created.lane })
    flushOnceResolved(created)

    return created.lane
  }

  function flushOnceResolved(controls: LaneControls): void {
    void session.ensureResolved().then(controls.flush)
  }

  function flushAllOnceResolved(): void {
    for (const { controls } of lanes.values()) flushOnceResolved(controls)
  }

  function resetAll(): void {
    for (const { controls } of lanes.values()) controls.reset()
  }

  function drainAll(): Promise<void[]> {
    const drains = [...lanes.values()].map(({ controls }) => controls.drain())

    return Promise.all(drains)
  }

  function resync(key: string | null): void {
    for (const { controls } of lanes.values()) {
      if (key === null || controls.owns(key)) void controls.resync()
    }
  }

  return { register }
})
