import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { readOnly, type Database } from '@/platform/database'
import { createIsolatedHook, type EventHook } from '@/utils/event-hook'
import { cascadeWidener, type CascadeWidener } from './cascades'
import { createLiveReads, type ReadListener } from './live-reads'
import { applyPulledPage, readCursor } from './pulled-page'
import type { Read, ReadCall } from './read'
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

export type ReadPort = {
  watch: <Args extends unknown[], Result>(
    read: Read<Args, Result>,
    call: ReadCall<Args>,
    listener: ReadListener<Result>
  ) => () => void
}

export type DeviceKinds<W extends WriteSet> = { writes: W; tables: readonly SQLiteTable[] }

type Hooks = {
  hub: TouchedHub
  logged: EventHook<string>
  widen: CascadeWidener
}

type Engines = { db: Database; registry: WriteRegistry; hooks: Hooks }

function writeCall(db: Database, write: Write<unknown, unknown>, hooks: Hooks) {
  return async (member_id: string, input: unknown): Promise<WriteResult> => {
    const { change_id, changes, logged } = await runWrite(db, write, { member_id, input })
    const tables = hooks.widen(changes)

    hooks.hub.announce(tables)

    if (logged) void hooks.logged.emit(member_id)

    return { change_id, tables, logged }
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
    const { changes, blocked } = await applyPulledPage({ db, registry }, member_id, entries)
    const tables = hooks.widen(changes)

    hooks.hub.announce(tables)

    return { tables, blocked }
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

export function createDeviceEngine<W extends WriteSet>(db: Database, kinds: DeviceKinds<W>) {
  const { writes, tables } = kinds
  const widen = cascadeWidener(tables)
  const registry = createWriteRegistry()
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()
  const hooks = { hub, logged, widen }
  const erased = Object.values(writes).map(eraseWrite)

  registry.register(erased)

  const reader = readOnly(db)
  const reads: ReadPort = createLiveReads(reader, hub)

  const changes = syncChanges({ db, registry, hooks })

  return {
    writes: writePort(db, writes, hooks),
    reads,
    startSync: syncStarter(changes, logged)
  }
}

export type DeviceEngine<W extends WriteSet> = ReturnType<typeof createDeviceEngine<W>>
