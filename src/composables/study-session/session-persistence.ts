import { parseSnapshot } from './session-snapshot-parse'

const STORAGE_KEY = 'study-session'

export function readStoredSnapshot(): unknown {
  const stored = localStorage.getItem(STORAGE_KEY)

  if (stored === null) return undefined

  try {
    return JSON.parse(stored) as unknown
  } catch {
    return undefined
  }
}

export function writeStoredSnapshot(value: unknown) {
  const serialized = JSON.stringify(value)

  localStorage.setItem(STORAGE_KEY, serialized)
}

export function clearPersistedSession() {
  localStorage.removeItem(STORAGE_KEY)
}

export function readResumableDeckIds(): number[] | undefined {
  const stored = readStoredSnapshot()

  if (stored === undefined) return undefined

  const snapshot = parseSnapshot(stored)

  if (!snapshot) clearPersistedSession()

  return snapshot?.deck_ids
}
