import { DatabaseBusyError, DatabaseNewerThanAppError, openDatabase } from '@/platform/database'
import logger from '@/utils/logger'
import {
  createDeviceEngine,
  type DeviceEngine,
  type DeviceKinds,
  type ReadPort,
  type WritePort
} from './engine'
import type { ReadListener } from './live-reads'
import type { Read, ReadCall } from './read'
import type { SyncSpec } from './start-sync'
import { changeUpgrades } from './upgrades'
import type { WriteResult, WriteSet } from './write'

export type DeviceDatabaseStatus = 'opening' | 'ready' | 'busy' | 'newer' | 'failed'

export type BlockedStatus = Exclude<DeviceDatabaseStatus, 'opening' | 'ready'>

type SettledStatus = Exclude<DeviceDatabaseStatus, 'opening'>

export type DeviceDatabaseOutcome<W extends WriteSet = WriteSet> =
  | { status: 'ready'; engine: DeviceEngine<W> }
  | { status: BlockedStatus; error: unknown }

export type DeviceSpec<W extends WriteSet> = DeviceKinds<W> & { sync: SyncSpec }

export type DeviceHandle<W extends WriteSet> = {
  status: { now: () => DeviceDatabaseStatus; settled: Promise<SettledStatus> }
  writes: WritePort<W>
  reads: ReadPort
  close: () => void
}

type OpenDatabase = typeof openDatabase

type WriteCall = (member_id: string, input: unknown) => Promise<WriteResult>

export const DEVICE_DATABASE_NAME = 'device'

export class DeviceUnavailableError extends Error {
  constructor(readonly status: BlockedStatus) {
    super(`device database is not ready: ${status}`)
    this.name = 'DeviceUnavailableError'
  }
}

function failureStatus(error: unknown) {
  if (error instanceof DatabaseBusyError) return 'busy'
  if (error instanceof DatabaseNewerThanAppError) return 'newer'

  return 'failed'
}

export async function bootDeviceDatabase<W extends WriteSet>(
  kinds: DeviceKinds<W>,
  open: OpenDatabase = openDatabase
): Promise<DeviceDatabaseOutcome<W>> {
  try {
    const upgrades = changeUpgrades()
    const db = await open(DEVICE_DATABASE_NAME, upgrades)
    const engine = createDeviceEngine(db, kinds)

    return { status: 'ready', engine }
  } catch (error) {
    return { status: failureStatus(error), error }
  }
}

async function openEngine<W extends WriteSet>(kinds: DeviceKinds<W>, open: OpenDatabase) {
  const outcome = await bootDeviceDatabase(kinds, open)

  if (outcome.status === 'failed') logger.error('Device database failed to open', outcome.error)

  return outcome
}

function deferredWrites<W extends WriteSet>(
  writes: W,
  opened: Promise<DeviceDatabaseOutcome<W>>
): WritePort<W> {
  const calls = Object.keys(writes).map((name) => {
    async function call(member_id: string, input: unknown) {
      const outcome = await opened

      if (outcome.status !== 'ready') throw new DeviceUnavailableError(outcome.status)

      const port = outcome.engine.writes as Record<string, WriteCall>

      return port[name](member_id, input)
    }

    return [name, call] as const
  })

  return Object.fromEntries(calls) as WritePort<W>
}

function deferredReads<W extends WriteSet>(opened: Promise<DeviceDatabaseOutcome<W>>): ReadPort {
  function watch<Args extends unknown[], Result>(
    read: Read<Args, Result>,
    call: ReadCall<Args>,
    listener: ReadListener<Result>
  ) {
    let cancelled = false
    let detach = () => {}

    function refuse(status: BlockedStatus) {
      const error = new DeviceUnavailableError(status)

      listener({ error })
    }

    function attach(outcome: DeviceDatabaseOutcome<W>) {
      if (cancelled) return
      if (outcome.status !== 'ready') return refuse(outcome.status)

      detach = outcome.engine.reads.watch(read, call, listener)
    }

    void opened.then(attach)

    return () => {
      cancelled = true
      detach()
    }
  }

  return { watch }
}

export function openDevice<W extends WriteSet>(
  spec: DeviceSpec<W>,
  open: OpenDatabase = openDatabase
): DeviceHandle<W> {
  const { writes, tables, sync } = spec
  const opened = openEngine({ writes, tables }, open)
  let current: DeviceDatabaseStatus = 'opening'
  let closed = false
  let stopSync = () => {}

  function settle(outcome: DeviceDatabaseOutcome<W>): SettledStatus {
    current = outcome.status

    if (outcome.status === 'ready' && !closed) stopSync = outcome.engine.startSync(sync)

    return outcome.status
  }

  function close() {
    closed = true
    stopSync()
  }

  const settled = opened.then(settle)

  return {
    status: { now: () => current, settled },
    writes: deferredWrites(writes, opened),
    reads: deferredReads(opened),
    close
  }
}
