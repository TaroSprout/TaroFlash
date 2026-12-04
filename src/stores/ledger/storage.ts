import { parseOp, type LedgerOp } from './ops'

type OutboxChange = (stored: LedgerOp[]) => LedgerOp[]

const VERSION = 1

const KEY_PREFIX = 'ledger-outbox:'

function outboxKey(member_id: string): string {
  return `${KEY_PREFIX}${member_id}`
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function isOp(op: LedgerOp | undefined): op is LedgerOp {
  return op !== undefined
}

function parseOutbox(stored: string | null): LedgerOp[] {
  if (stored === null) return []

  const data: unknown = JSON.parse(stored)

  if (!isRecord(data) || data.version !== VERSION || !Array.isArray(data.ops)) return []

  return data.ops.map(parseOp).filter(isOp)
}

function writeOutbox(member_id: string, ops: readonly LedgerOp[]): void {
  const key = outboxKey(member_id)

  if (ops.length === 0) return localStorage.removeItem(key)

  const serialized = JSON.stringify({ version: VERSION, ops })

  localStorage.setItem(key, serialized)
}

function updateOutbox(member_id: string, change: OutboxChange): void {
  try {
    const stored = readOutbox(member_id)
    const next = change(stored)

    writeOutbox(member_id, next)
  } catch {
    return
  }
}

export function readOutbox(member_id: string): LedgerOp[] {
  const key = outboxKey(member_id)

  try {
    const stored = localStorage.getItem(key)

    return parseOutbox(stored)
  } catch {
    return []
  }
}

export function addToOutbox(member_id: string, op: LedgerOp): void {
  updateOutbox(member_id, (stored) =>
    stored.some(({ id }) => id === op.id) ? stored : [...stored, op]
  )
}

export function removeFromOutbox(member_id: string, ids: ReadonlySet<string>): void {
  updateOutbox(member_id, (stored) => stored.filter(({ id }) => !ids.has(id)))
}

export function onOutboxChange(handler: () => void): () => void {
  function onStorage({ key }: StorageEvent): void {
    if (key === null || key.startsWith(KEY_PREFIX)) handler()
  }

  window.addEventListener('storage', onStorage)

  return () => window.removeEventListener('storage', onStorage)
}
