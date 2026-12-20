import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { readOnly, type Database } from '@/platform/database'
import { createIsolatedHook, type EventHook } from '@/utils/event-hook'
import { cascadeWidener, type CascadeWidener } from './cascades'
import { createLiveReads, type ReadListener } from './live-reads'
import { createPendingLog, type PendingLog } from './pending-log'
import { applyPulledPage, readCursor } from './pulled-page'
import type { Read, ReadCall } from './read'
import { createWriteRegistry, type WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { startMemberSync, type SyncChanges, type SyncSpec } from './start-sync'
import { changeRecorder, type ChangeRecorder } from './table-changes'
import { createTouchedHub, type TouchedHub } from './touched'
import {
  eraseWrite,
  runWrite,
  type InputOf,
  type ResponseOf,
  type Write,
  type WriteSet
} from './write'

export type WritePort<W extends WriteSet> = {
  [K in keyof W]: (member_id: string, input: InputOf<W[K]>) => Promise<ResponseOf<W[K]>>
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

type Engines = {
  db: Database
  registry: WriteRegistry
  recorder: ChangeRecorder
  hooks: Hooks
  log: Promise<PendingLog>
}

type WriteEngine = Pick<Engines, 'db' | 'recorder' | 'hooks' | 'log'>

function writeCall(engine: WriteEngine, write: Write<unknown, unknown, unknown>) {
  const { db, recorder, hooks } = engine

  return async (member_id: string, input: unknown): Promise<unknown> => {
    const call = { member_id, input }
    const pending_log = await engine.log

    const { changes, response } = await runWrite({ db, recorder, log: pending_log }, write, call)
    const tables = hooks.widen(changes)

    hooks.hub.announce(tables)

    void hooks.logged.emit(member_id)

    return response
  }
}

function writePort<W extends WriteSet>(engine: WriteEngine, writes: W) {
  const calls = Object.entries(writes).map(([key, write]) => {
    const erased = eraseWrite(write)

    return [key, writeCall(engine, erased)] as const
  })

  return Object.fromEntries(calls) as WritePort<W>
}

function syncChanges({ db, registry, recorder, hooks, log }: Engines): SyncChanges {
  async function applyPulled(member_id: string, entries: readonly PulledEntry[]) {
    const store = { db, registry, recorder, log: await log }
    const { changes, blocked } = await applyPulledPage(store, member_id, entries)
    const tables = hooks.widen(changes)

    hooks.hub.announce(tables)

    return { tables, blocked }
  }

  return {
    readUnsent: async (member_id: string, limit?: number) => (await log).unsent(member_id, limit),
    markSent: async (change_ids: readonly string[]) => (await log).markSent(change_ids),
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
  const recorder = changeRecorder(tables)
  const registry = createWriteRegistry()
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()
  const hooks = { hub, logged, widen }
  const erased = Object.values(writes).map(eraseWrite)

  registry.register(erased)

  const log = createPendingLog(db, tables, registry)
  const ready = log.then(() => undefined)

  log.catch(() => undefined)
  ready.catch(() => undefined)

  const reader = readOnly(db)
  const reads: ReadPort = createLiveReads(reader, hub)

  const changes = syncChanges({ db, registry, recorder, hooks, log })

  return {
    writes: writePort({ db, recorder, hooks, log }, writes),
    reads,
    startSync: syncStarter(changes, logged),
    ready
  }
}

export type DeviceEngine<W extends WriteSet> = ReturnType<typeof createDeviceEngine<W>>
