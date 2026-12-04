import { isFiniteNumber, isPlainObject } from '@shared/guards'
import type { DeviceStorage } from './device-storage'
import type { SyncOp } from './domain'

type StoredEntry<Op extends SyncOp> = { seq: number; op: Op }

type Parse<Op extends SyncOp> = (stored: unknown) => Op | undefined

type Space<Op extends SyncOp> = { prefix: string; parse: Parse<Op>; device: DeviceStorage }

export type Outbox<Op extends SyncOp> = ReturnType<typeof createOutbox<Op>>

const VERSION = 1

let last_seq = 0

function memberPrefix(space_prefix: string, member_id: string): string {
  return `${space_prefix}${member_id}:`
}

function opKey(space_prefix: string, member_id: string, id: string): string {
  return `${memberPrefix(space_prefix, member_id)}${id}`
}

function nextSeq(): number {
  const now = Date.now()

  last_seq = Math.max(now, last_seq + 1)

  return last_seq
}

function parseEntry<Op extends SyncOp>(stored: string | null, parse: Parse<Op>) {
  if (stored === null) return undefined

  try {
    const data: unknown = JSON.parse(stored)

    if (!isPlainObject(data) || data.version !== VERSION || !isFiniteNumber(data.seq))
      return undefined

    const op = parse(data.op)

    return op && { seq: data.seq, op }
  } catch {
    return undefined
  }
}

async function readEntry<Op extends SyncOp>({ device, parse }: Space<Op>, key: string) {
  const stored = await device.get(key)

  return parseEntry(stored, parse)
}

function isEntry<Op extends SyncOp>(entry: StoredEntry<Op> | undefined): entry is StoredEntry<Op> {
  return entry !== undefined
}

function bySeq<Op extends SyncOp>(a: StoredEntry<Op>, b: StoredEntry<Op>): number {
  return a.seq - b.seq || a.op.id.localeCompare(b.op.id)
}

async function readOutbox<Op extends SyncOp>(space: Space<Op>, member_id: string): Promise<Op[]> {
  try {
    const prefix = memberPrefix(space.prefix, member_id)
    const keys = await space.device.keys(prefix)
    const reads = keys.map((key) => readEntry(space, key))
    const entries = await Promise.all(reads)

    return entries
      .filter(isEntry)
      .sort(bySeq)
      .map(({ op }) => op)
  } catch {
    return []
  }
}

async function addToOutbox<Op extends SyncOp>(
  { prefix, device }: Space<Op>,
  member_id: string,
  op: Op
): Promise<void> {
  const key = opKey(prefix, member_id, op.id)

  try {
    if ((await device.get(key)) !== null) return

    const seq = nextSeq()
    const serialized = JSON.stringify({ version: VERSION, seq, op })

    await device.set(key, serialized)
  } catch {
    return
  }
}

async function removeFromOutbox<Op extends SyncOp>(
  { prefix, device }: Space<Op>,
  member_id: string,
  ids: ReadonlySet<string>
): Promise<void> {
  try {
    const keys = [...ids].map((id) => opKey(prefix, member_id, id))
    const removals = keys.map((key) => device.remove(key))

    await Promise.all(removals)
  } catch {
    return
  }
}

export function createOutbox<Op extends SyncOp>(
  name: string,
  parse: Parse<Op>,
  device: DeviceStorage
) {
  const space: Space<Op> = { prefix: `${name}-outbox:`, parse, device }

  let writes: Promise<unknown> = Promise.resolve()

  function inOrder<Result>(step: () => Promise<Result>): Promise<Result> {
    const next = writes.then(step)

    writes = next

    return next
  }

  return {
    read: (member_id: string) => inOrder(() => readOutbox(space, member_id)),
    add: (member_id: string, op: Op) => inOrder(() => addToOutbox(space, member_id, op)),
    remove: (member_id: string, ids: ReadonlySet<string>) =>
      inOrder(() => removeFromOutbox(space, member_id, ids)),
    owns: (key: string) => key.startsWith(space.prefix)
  }
}
