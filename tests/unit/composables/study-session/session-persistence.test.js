import { describe, test, expect, beforeEach } from 'vite-plus/test'
import {
  readStoredSnapshot,
  writeStoredSnapshot,
  clearPersistedSession,
  readResumableDeckIds
} from '@/composables/study-session/session-persistence'

const STORAGE_KEY = 'study-session'

beforeEach(() => {
  sessionStorage.clear()
})

function makeSnapshot(overrides = {}) {
  return {
    version: 2,
    session_id: 'a1b2c3d4-0000-4000-8000-000000000000',
    deck_ids: [1],
    queue: [10, 11],
    entries: [],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

describe('writeStoredSnapshot', () => {
  test('writes to sessionStorage under the study-session key immediately', () => {
    writeStoredSnapshot(makeSnapshot())

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY))).toEqual(makeSnapshot())
  })
})

describe('readStoredSnapshot', () => {
  test('returns undefined when nothing was ever written', () => {
    expect(readStoredSnapshot()).toBeUndefined()
  })

  test('returns the stored value as written, without validating it', () => {
    writeStoredSnapshot({ anything: true })

    expect(readStoredSnapshot()).toEqual({ anything: true })
  })

  test('returns undefined for a value that is not JSON', () => {
    sessionStorage.setItem(STORAGE_KEY, '{not json')

    expect(readStoredSnapshot()).toBeUndefined()
  })
})

describe('readResumableDeckIds', () => {
  test('returns undefined when nothing was ever written', () => {
    expect(readResumableDeckIds()).toBeUndefined()
  })

  test('returns the deck ids of a current-version snapshot', () => {
    writeStoredSnapshot(makeSnapshot({ deck_ids: [3, 4] }))

    expect(readResumableDeckIds()).toEqual([3, 4])
  })

  test('clears and returns undefined for a v1 snapshot (no version)', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ deck_ids: [1], card_ids: [10] }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a snapshot from another version even when it is otherwise v2-shaped', () => {
    writeStoredSnapshot(makeSnapshot({ version: 3 }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test.each([
    ['missing', undefined],
    ['not a list', 1],
    ['not ids', ['1']]
  ])('clears a snapshot whose deck ids are %s', (_name, deck_ids) => {
    writeStoredSnapshot(makeSnapshot({ deck_ids }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('clearPersistedSession', () => {
  test('removes the sessionStorage key entirely, not just resets to a JSON "undefined" string', () => {
    writeStoredSnapshot(makeSnapshot())
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull()

    clearPersistedSession()

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
