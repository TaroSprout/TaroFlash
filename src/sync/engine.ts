import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { readOnly, type Database } from '@/platform/database'
import { createIsolatedHook, type EventHook } from '@/utils/event-hook'
import { createChangeTransactions, type ChangeTransactions } from './change-transaction'
import { createLiveReads, type ReadListener } from './live-reads'
import { createPendingLog, type PendingLog } from './pending-log'
import { applyPulledPage, readCursor } from './pulled-page'
import type { Read, ReadCall } from './read'
import { createWriteRegistry, type WriteRegistry } from './registry'
import type { PulledEntry } from './remote'
import { startMemberSync, type SyncChanges, type SyncSpec } from './sync-loop'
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

type EngineParts = {
  db: Database
  registry: WriteRegistry
  transactions: ChangeTransactions
  log: Promise<PendingLog>
  logged: EventHook<string>
}

function writeCall(parts: EngineParts, write: Write<unknown, unknown, unknown>) {
  const { transactions, logged } = parts

  return async (member_id: string, input: unknown): Promise<unknown> => {
    const log = await parts.log
    const response = await runWrite({ transactions, log }, write, { member_id, input })

    void logged.emit(member_id)

    return response
  }
}

function writePort<W extends WriteSet>(parts: EngineParts, writes: W) {
  const calls = Object.entries(writes).map(([key, write]) => {
    const erased = eraseWrite(write)

    return [key, writeCall(parts, erased)] as const
  })

  return Object.fromEntries(calls) as WritePort<W>
}

function syncChanges({ db, registry, transactions, log }: EngineParts): SyncChanges {
  async function applyPulled(member_id: string, entries: readonly PulledEntry[]) {
    const store = { transactions, registry, log: await log }

    return applyPulledPage(store, member_id, entries)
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
  const transactions = createChangeTransactions(db, tables)
  const registry = createWriteRegistry()
  const logged = createIsolatedHook<string>()
  const erased = Object.values(writes).map(eraseWrite)

  registry.register(erased)

  const log = createPendingLog(db, tables, registry)
  const ready = log.then(() => undefined)

  log.catch(() => undefined)
  ready.catch(() => undefined)

  const reader = readOnly(db)
  const reads: ReadPort = createLiveReads(reader, transactions)

  const parts = { db, registry, transactions, log, logged }
  const changes = syncChanges(parts)

  return {
    writes: writePort(parts, writes),
    reads,
    startSync: syncStarter(changes, logged),
    ready
  }
}

export type DeviceEngine<W extends WriteSet> = ReturnType<typeof createDeviceEngine<W>>
