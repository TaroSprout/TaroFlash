import { isFiniteNumber, isPlainObject } from '@shared/guards'
import { parseOp, type LedgerOp } from './ops'

type StoredEntry = { seq: number; op: LedgerOp }

const VERSION = 1

const KEY_PREFIX = 'ledger-outbox:'

let last_seq = 0

function memberPrefix(member_id: string): string {
  return `${KEY_PREFIX}${member_id}:`
}

function opKey(member_id: string, id: string): string {
  return `${memberPrefix(member_id)}${id}`
}

function nextSeq(): number {
  const now = Date.now()

  last_seq = Math.max(now, last_seq + 1)

  return last_seq
}

function memberKeys(member_id: string): string[] {
  const prefix = memberPrefix(member_id)
  const keys: string[] = []

  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)

    if (key?.startsWith(prefix)) keys.push(key)
  }

  return keys
}

function parseEntry(stored: string | null): StoredEntry | undefined {
  if (stored === null) return undefined

  try {
    const data: unknown = JSON.parse(stored)

    if (!isPlainObject(data) || data.version !== VERSION || !isFiniteNumber(data.seq))
      return undefined

    const op = parseOp(data.op)

    return op && { seq: data.seq, op }
  } catch {
    return undefined
  }
}

function readEntry(key: string): StoredEntry | undefined {
  const stored = localStorage.getItem(key)

  return parseEntry(stored)
}

function isEntry(entry: StoredEntry | undefined): entry is StoredEntry {
  return entry !== undefined
}

function bySeq(a: StoredEntry, b: StoredEntry): number {
  return a.seq - b.seq || a.op.id.localeCompare(b.op.id)
}

export function readOutbox(member_id: string): LedgerOp[] {
  try {
    const keys = memberKeys(member_id)
    const entries = keys.map(readEntry).filter(isEntry)

    return entries.sort(bySeq).map(({ op }) => op)
  } catch {
    return []
  }
}

export function addToOutbox(member_id: string, op: LedgerOp): void {
  const key = opKey(member_id, op.id)

  try {
    if (localStorage.getItem(key) !== null) return

    const seq = nextSeq()
    const serialized = JSON.stringify({ version: VERSION, seq, op })

    localStorage.setItem(key, serialized)
  } catch {
    return
  }
}

export function removeFromOutbox(member_id: string, ids: ReadonlySet<string>): void {
  try {
    const keys = [...ids].map((id) => opKey(member_id, id))

    for (const key of keys) localStorage.removeItem(key)
  } catch {
    return
  }
}

export function onOutboxChange(handler: () => void): () => void {
  function onStorage({ key }: StorageEvent): void {
    if (key === null || key.startsWith(KEY_PREFIX)) handler()
  }

  window.addEventListener('storage', onStorage)

  return () => window.removeEventListener('storage', onStorage)
}
