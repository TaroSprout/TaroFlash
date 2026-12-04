import { isFiniteNumber, isPlainObject } from '@shared/guards'
import type { SyncOp } from './domain'

type StoredEntry<Op extends SyncOp> = { seq: number; op: Op }

type Parse<Op extends SyncOp> = (stored: unknown) => Op | undefined

type Space<Op extends SyncOp> = { prefix: string; parse: Parse<Op> }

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

function memberKeys(space_prefix: string, member_id: string): string[] {
  const prefix = memberPrefix(space_prefix, member_id)
  const keys: string[] = []

  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)

    if (key?.startsWith(prefix)) keys.push(key)
  }

  return keys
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

function readEntry<Op extends SyncOp>(key: string, parse: Parse<Op>) {
  const stored = localStorage.getItem(key)

  return parseEntry(stored, parse)
}

function isEntry<Op extends SyncOp>(entry: StoredEntry<Op> | undefined): entry is StoredEntry<Op> {
  return entry !== undefined
}

function bySeq<Op extends SyncOp>(a: StoredEntry<Op>, b: StoredEntry<Op>): number {
  return a.seq - b.seq || a.op.id.localeCompare(b.op.id)
}

function readOutbox<Op extends SyncOp>({ prefix, parse }: Space<Op>, member_id: string): Op[] {
  try {
    const keys = memberKeys(prefix, member_id)
    const entries = keys.map((key) => readEntry(key, parse)).filter(isEntry)

    return entries.sort(bySeq).map(({ op }) => op)
  } catch {
    return []
  }
}

function addToOutbox<Op extends SyncOp>({ prefix }: Space<Op>, member_id: string, op: Op): void {
  const key = opKey(prefix, member_id, op.id)

  try {
    if (localStorage.getItem(key) !== null) return

    const seq = nextSeq()
    const serialized = JSON.stringify({ version: VERSION, seq, op })

    localStorage.setItem(key, serialized)
  } catch {
    return
  }
}

function removeFromOutbox(prefix: string, member_id: string, ids: ReadonlySet<string>): void {
  try {
    const keys = [...ids].map((id) => opKey(prefix, member_id, id))

    for (const key of keys) localStorage.removeItem(key)
  } catch {
    return
  }
}

export function createOutbox<Op extends SyncOp>(name: string, parse: Parse<Op>) {
  const space: Space<Op> = { prefix: `${name}-outbox:`, parse }

  return {
    read: (member_id: string) => readOutbox(space, member_id),
    add: (member_id: string, op: Op) => addToOutbox(space, member_id, op),
    remove: (member_id: string, ids: ReadonlySet<string>) =>
      removeFromOutbox(space.prefix, member_id, ids),
    owns: (key: string) => key.startsWith(space.prefix)
  }
}

export function onOutboxChange(handler: (key: string | null) => void): () => void {
  function onStorage({ key }: StorageEvent): void {
    handler(key)
  }

  window.addEventListener('storage', onStorage)

  return () => window.removeEventListener('storage', onStorage)
}
