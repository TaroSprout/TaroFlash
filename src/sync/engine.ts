import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { readOnly, type Database } from '@/platform/database'
import { createIsolatedHook, type EventHook } from '@/utils/event-hook'
import { installChangeCapture, type ChangeCapture } from './change-capture'
import { createLiveReads, type ReadListener } from './live-reads'
import { createMemberLog, type MemberLog } from './member-log'
import type { Read, ReadCall } from './read'
import { createWriteRegistry } from './registry'
import { startMemberSync, type SyncChanges, type SyncSpec } from './sync-loop'
import {
  eraseWrite,
  runWrite,
  runWriteList,
  type InputOf,
  type ResponseOf,
  type Write,
  type WriteSet
} from './write'

export type WritePort<W extends WriteSet> = {
  [K in keyof W]: (member_id: string, input: InputOf<W[K]>) => Promise<ResponseOf<W[K]>>
}

export type BatchPort<W extends WriteSet> = {
  [K in keyof W]: (
    member_id: string,
    inputs: readonly InputOf<W[K]>[]
  ) => Promise<ResponseOf<W[K]>[]>
}

export type ReadPort = {
  watch: <Args extends unknown[], Result>(
    read: Read<Args, Result>,
    call: ReadCall<Args>,
    listener: ReadListener<Result>
  ) => () => void
}

export type DeviceKinds<W extends WriteSet> = { writes: W; tables: readonly SQLiteTable[] }

export type DeviceEngine<W extends WriteSet> = {
  writes: WritePort<W>
  batches: BatchPort<W>
  reads: ReadPort
  startSync: (spec: SyncSpec) => () => void
}

type EngineParts = {
  capture: Pick<ChangeCapture, 'change'>
  log: MemberLog
  logged: EventHook<string>
}

type AnyWrite = Write<unknown, unknown, unknown>

function writeCall(parts: EngineParts, write: AnyWrite) {
  const { capture, log, logged } = parts

  return async (member_id: string, input: unknown): Promise<unknown> => {
    const response = await runWrite({ capture, log }, write, { member_id, input })

    void logged.emit(member_id)

    return response
  }
}

function batchCall(parts: EngineParts, write: AnyWrite) {
  const { capture, log, logged } = parts

  return async (member_id: string, inputs: readonly unknown[]): Promise<unknown[]> => {
    if (inputs.length === 0) return []

    const responses = await runWriteList({ capture, log }, write, { member_id, inputs })

    void logged.emit(member_id)

    return responses
  }
}

function callPerWrite<Call>(writes: WriteSet, callFor: (write: AnyWrite) => Call) {
  const calls = Object.entries(writes).map(([key, write]) => {
    const erased = eraseWrite(write)

    return [key, callFor(erased)] as const
  })

  return Object.fromEntries(calls)
}

function writePort<W extends WriteSet>(parts: EngineParts, writes: W) {
  return callPerWrite(writes, (write) => writeCall(parts, write)) as WritePort<W>
}

function batchPort<W extends WriteSet>(parts: EngineParts, writes: W) {
  return callPerWrite(writes, (write) => batchCall(parts, write)) as BatchPort<W>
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

export async function createDeviceEngine<W extends WriteSet>(
  db: Database,
  kinds: DeviceKinds<W>
): Promise<DeviceEngine<W>> {
  const { writes, tables } = kinds
  const registry = createWriteRegistry()
  const logged = createIsolatedHook<string>()
  const erased = Object.values(writes).map(eraseWrite)

  registry.register(erased)

  const capture = await installChangeCapture(db, tables)
  const log = createMemberLog(db, { capture, registry })
  const reader = readOnly(db)
  const reads: ReadPort = createLiveReads(reader, capture)

  const parts = { capture, log, logged }

  return {
    writes: writePort(parts, writes),
    batches: batchPort(parts, writes),
    reads,
    startSync: syncStarter(log, logged)
  }
}
