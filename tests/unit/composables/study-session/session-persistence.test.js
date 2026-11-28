import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import {
  usePersistedSession,
  readPersistedSession,
  clearPersistedSession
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

describe('usePersistedSession', () => {
  test('returns undefined when nothing has been persisted yet', () => {
    expect(usePersistedSession().value).toBeUndefined()
  })

  test('writing .value persists to sessionStorage under the study-session key', async () => {
    const persisted = usePersistedSession()
    persisted.value = makeSnapshot()
    await nextTick()

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY))).toEqual(makeSnapshot())
  })

  test('a fresh usePersistedSession() call reads the previously written snapshot', async () => {
    usePersistedSession().value = makeSnapshot({ completed: true })
    await nextTick()

    expect(usePersistedSession().value).toEqual(makeSnapshot({ completed: true }))
  })
})

describe('readPersistedSession', () => {
  test('returns undefined when nothing was ever written', () => {
    expect(readPersistedSession()).toBeUndefined()
  })

  test('returns the persisted snapshot after a write', async () => {
    usePersistedSession().value = makeSnapshot()
    await nextTick()

    expect(readPersistedSession()).toEqual(makeSnapshot())
  })

  test('keeps a snapshot whose entries carry the retrievability they were graded at', async () => {
    const entry = {
      card_id: 10,
      result: { card_id: 10, passed: true },
      review: {},
      prior: {},
      save: 'saved',
      retrievability: 0.6
    }
    const snapshot = makeSnapshot({ entries: [entry] })
    usePersistedSession().value = snapshot
    await nextTick()

    expect(readPersistedSession()).toEqual(snapshot)
  })

  test('returns undefined after clearPersistedSession()', async () => {
    usePersistedSession().value = makeSnapshot()
    await nextTick()
    expect(readPersistedSession()).toBeDefined()

    clearPersistedSession()

    expect(readPersistedSession()).toBeUndefined()
  })

  // ── Stale snapshot rejection ──────────────────────────────────
  // An older build's sessionStorage shape (mode/config_override instead of a
  // boolean `completed`) must never be resumed from — reading it clears the
  // key and returns undefined instead of handing back a stale-shaped object.

  test('clears and returns undefined for an old-shape snapshot (mode + config_override, no completed)', async () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        deck_ids: [1],
        card_ids: [10],
        results: [],
        mode: 'studying',
        config_override: { shuffle: true }
      })
    )

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears and returns undefined for a v1 snapshot (card_ids + results, no version)', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        session_id: 'a1b2c3d4-0000-4000-8000-000000000000',
        deck_ids: [1],
        card_ids: [10],
        results: [],
        completed: false
      })
    )

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a snapshot from another version even when it is otherwise v2-shaped', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(makeSnapshot({ version: 3 })))

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test.each([
    ['session_id', { session_id: undefined }],
    ['deck_ids', { deck_ids: undefined }],
    ['queue', { queue: undefined }],
    ['entries', { entries: undefined }],
    ['sides', { sides: undefined }],
    ['sides as a map', { sides: [] }],
    ['closed as a boolean', { closed: 'no' }],
    ['completed as a boolean', { completed: 'studying' }]
  ])('rejects a snapshot without %s', (_field, overrides) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(makeSnapshot(overrides)))

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('accepts a valid current-shape snapshot with completed: true', async () => {
    usePersistedSession().value = makeSnapshot({ completed: true })
    await nextTick()

    expect(readPersistedSession()).toEqual(makeSnapshot({ completed: true }))
  })
})

describe('clearPersistedSession', () => {
  test('removes the sessionStorage key entirely, not just resets to a JSON "undefined" string', async () => {
    usePersistedSession().value = makeSnapshot()
    await nextTick()
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull()

    clearPersistedSession()

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
