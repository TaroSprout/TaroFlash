import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import {
  usePersistedSession,
  readPersistedSession,
  readPersistedRewards,
  clearPersistedSession
} from '@/composables/study-session/session-persistence'

const STORAGE_KEY = 'study-session'

beforeEach(() => {
  sessionStorage.clear()
})

function makeSnapshot(overrides = {}) {
  return {
    session_id: 'a1b2c3d4-0000-4000-8000-000000000000',
    deck_ids: [1],
    card_ids: [10, 11],
    results: [],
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

  test('keeps a snapshot that carries a rewards slice', async () => {
    const snapshot = makeSnapshot({ rewards: { close_call_card_ids: [10] } })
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

  test('rejects a snapshot missing deck_ids entirely', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        session_id: 'a1b2c3d4-0000-4000-8000-000000000000',
        card_ids: [10],
        results: [],
        completed: false
      })
    )

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('rejects a snapshot missing session_id (stale pre-identity shape)', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ deck_ids: [1], card_ids: [10], results: [], completed: false })
    )

    expect(readPersistedSession()).toBeUndefined()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('rejects a snapshot whose completed field is not a boolean', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ deck_ids: [1], card_ids: [10], results: [], completed: 'studying' })
    )

    expect(readPersistedSession()).toBeUndefined()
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

describe('readPersistedRewards', () => {
  test('keeps every well-formed field', () => {
    const slice = {
      pass_card_ids: [1, 2],
      close_call_card_ids: [2],
      hot_streak_run: 2,
      hot_streak_paid: false
    }

    expect(readPersistedRewards(slice)).toEqual(slice)
  })

  test.each([undefined, null, 'broken', 4])('reads %s as an empty slice', (value) => {
    expect(readPersistedRewards(value)).toEqual({})
  })

  test('drops each malformed field on its own', () => {
    const slice = {
      pass_card_ids: 'oops',
      close_call_card_ids: [1, '2'],
      hot_streak_run: '3',
      hot_streak_paid: 1
    }

    expect(readPersistedRewards(slice)).toEqual({})
  })
})
