const STORAGE_KEY = 'study-session'

export const SNAPSHOT_VERSION = 2

export function readStoredSnapshot(): unknown {
  const stored = sessionStorage.getItem(STORAGE_KEY)

  if (stored === null) return undefined

  try {
    return JSON.parse(stored) as unknown
  } catch {
    return undefined
  }
}

export function writeStoredSnapshot(value: unknown) {
  const serialized = JSON.stringify(value)

  sessionStorage.setItem(STORAGE_KEY, serialized)
}

export function clearPersistedSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}

export function readResumableDeckIds(): number[] | undefined {
  const stored = readStoredSnapshot()

  if (stored === undefined) return undefined

  const deck_ids = resumableDeckIds(stored)

  if (!deck_ids) clearPersistedSession()

  return deck_ids
}

function resumableDeckIds(value: unknown): number[] | undefined {
  if (!value || typeof value !== 'object') return undefined

  const { version, deck_ids } = value as Record<string, unknown>

  if (version !== SNAPSHOT_VERSION || !Array.isArray(deck_ids)) return undefined
  if (!deck_ids.every(Number.isInteger)) return undefined

  return deck_ids as number[]
}
