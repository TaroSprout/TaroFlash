import { readOnly, type Database, type Executor } from '@/platform/database'
import { createIsolatedHook, type EventHook } from '@/utils/event-hook'
import { applyPulledPage, readCursor } from './pulled-page'
import { createWriteRegistry, type WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { startMemberSync, type SyncChanges, type SyncSpec } from './start-sync'
import { createTouchedHub, type TouchedHub } from './touched'
import { readUnsent, removeSent } from './unsent'
import {
  eraseWrite,
  runWrite,
  type InputOf,
  type Write,
  type WriteResult,
  type WriteSet
} from './write'

export type WritePort<W extends WriteSet> = {
  [K in keyof W]: (member_id: string, input: InputOf<W[K]>) => Promise<WriteResult>
}

export type ReadPort = { reader: Executor; onTouched: TouchedHub['on'] }

type Hooks = {
  hub: TouchedHub
  logged: EventHook<string>
}

type Engines = { db: Database; registry: WriteRegistry; hooks: Hooks }

function writeCall(db: Database, write: Write<unknown, unknown>, hooks: Hooks) {
  return async (member_id: string, input: unknown) => {
    const result = await runWrite(db, write, { member_id, input })

    hooks.hub.announce(result.tables)

    if (result.logged) void hooks.logged.emit(member_id)

    return result
  }
}

function writePort<W extends WriteSet>(db: Database, writes: W, hooks: Hooks) {
  const calls = Object.entries(writes).map(([key, write]) => {
    const erased = eraseWrite(write)

    return [key, writeCall(db, erased, hooks)] as const
  })

  return Object.fromEntries(calls) as WritePort<W>
}

function syncChanges({ db, registry, hooks }: Engines): SyncChanges {
  async function applyPulled(member_id: string, entries: readonly PulledEntry[]) {
    const result = await applyPulledPage({ db, registry }, member_id, entries)

    hooks.hub.announce(result.tables)

    return result
  }

  return {
    readUnsent: (member_id: string, limit?: number) => readUnsent(db, member_id, limit),
    removeSent: (change_ids: readonly string[]) => removeSent(db, change_ids),
    readCursor: (member_id: string) => readCursor(db, member_id),
    applyPulledPage: applyPulled
  }
}

function syncStarter(changes: SyncChanges, logged: EventHook<string>) {
  let active: (() => void) | null = null

  return (spec: SyncSpec): (() => void) => {
    if (active) throw new Error('sync is already running on this engine')

    const stop = startMemberSync(changes, logged.on, spec)
    const own = () => {
      if (active !== own) return

      active = null
      stop()
    }

    active = own
    return own
  }
}

export function createDeviceEngine<W extends WriteSet>(db: Database, writes: W) {
  const registry = createWriteRegistry()
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()
  const hooks = { hub, logged }
  const erased = Object.values(writes).map(eraseWrite)

  registry.register(erased)

  const reads: ReadPort = { reader: readOnly(db), onTouched: hub.on }

  const changes = syncChanges({ db, registry, hooks })

  return {
    writes: writePort(db, writes, hooks),
    reads,
    startSync: syncStarter(changes, logged)
  }
}

export type DeviceEngine<W extends WriteSet> = ReturnType<typeof createDeviceEngine<W>>
