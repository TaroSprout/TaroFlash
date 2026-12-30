import {
  closeOnFailure,
  DatabaseBusyError,
  DatabaseNewerThanAppError,
  openDatabase
} from '@/platform/database'
import logger from '@/utils/logger'
import {
  createDeviceEngine,
  type BatchPort,
  type DeviceEngine,
  type DeviceKinds,
  type ReadPort,
  type WritePort
} from './engine'
import type { ReadListener } from './live-reads'
import type { Read, ReadCall } from './read'
import type { SyncSpec } from './sync-loop'
import { changeUpgrades } from './upgrades'
import type { WriteSet } from './write'

export type DeviceDatabaseStatus = 'opening' | 'ready' | 'busy' | 'newer' | 'failed'

export type BlockedStatus = Exclude<DeviceDatabaseStatus, 'opening' | 'ready'>

type SettledStatus = Exclude<DeviceDatabaseStatus, 'opening'>

export type DeviceSpec<W extends WriteSet> = DeviceKinds<W> & { sync: () => SyncSpec }

export type DeviceHandle<W extends WriteSet> = {
  status: { now: () => DeviceDatabaseStatus; settled: Promise<SettledStatus> }
  writes: WritePort<W>
  batches: BatchPort<W>
  reads: ReadPort
  close: () => void
}

type Opened<W extends WriteSet> =
  | { status: 'ready'; engine: DeviceEngine<W> }
  | { status: BlockedStatus }

type OpenDatabase = typeof openDatabase

type PortCall = (member_id: string, payload: never) => Promise<unknown>

type PickPort<W extends WriteSet> = (engine: DeviceEngine<W>) => Record<string, PortCall>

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

function blocked(error: unknown): Opened<never> {
  const status = failureStatus(error)

  if (status === 'failed') logger.error('Device database failed to open', error)

  return { status }
}

async function openEngine<W extends WriteSet>(
  kinds: DeviceKinds<W>,
  open: OpenDatabase
): Promise<Opened<W>> {
  try {
    const upgrades = changeUpgrades()
    const db = await open(DEVICE_DATABASE_NAME, upgrades)
    const create = () => createDeviceEngine(db, kinds)
    const engine = await closeOnFailure(db, create)

    return { status: 'ready', engine }
  } catch (error) {
    return blocked(error)
  }
}

function deferredCalls<W extends WriteSet>(
  names: readonly string[],
  opened: Promise<Opened<W>>,
  pick: PickPort<W>
) {
  const calls = names.map((name) => {
    async function call(member_id: string, payload: never) {
      const outcome = await opened

      if (outcome.status !== 'ready') throw new DeviceUnavailableError(outcome.status)

      const port = pick(outcome.engine)

      return port[name](member_id, payload)
    }

    return [name, call] as const
  })

  return Object.fromEntries(calls)
}

function deferredWrites<W extends WriteSet>(writes: W, opened: Promise<Opened<W>>) {
  const names = Object.keys(writes)

  return deferredCalls(names, opened, (engine) => engine.writes) as WritePort<W>
}

function deferredBatches<W extends WriteSet>(writes: W, opened: Promise<Opened<W>>) {
  const names = Object.keys(writes)

  return deferredCalls(names, opened, (engine) => engine.batches) as BatchPort<W>
}

function deferredReads<W extends WriteSet>(opened: Promise<Opened<W>>): ReadPort {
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

    function attach(outcome: Opened<W>) {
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

  function startOn(engine: DeviceEngine<W>) {
    const spec = sync()
    stopSync = engine.startSync(spec)
  }

  function settle(outcome: Opened<W>): SettledStatus {
    current = outcome.status

    if (outcome.status === 'ready' && !closed) startOn(outcome.engine)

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
    batches: deferredBatches(writes, opened),
    reads: deferredReads(opened),
    close
  }
}
