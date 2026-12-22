import { describe, test, expect, beforeEach } from 'vite-plus/test'
import {
  readStoredSnapshot,
  writeStoredSnapshot,
  clearPersistedSession,
  readResumableDeckIds
} from '@/composables/study-session/session-persistence'
import { testRound } from '@tests/fixtures/study-session'

const STORAGE_KEY = 'study-session'

beforeEach(() => {
  localStorage.clear()
})

function makeSnapshot(overrides = {}) {
  return {
    version: 11,
    session_id: 'a1b2c3d4-0000-4000-8000-000000000000',
    deck_ids: ['1'],
    queue: [10, 11],
    entries: [],
    sides: {},
    closed: false,
    completed: false,
    round: testRound(),
    ...overrides
  }
}

describe('writeStoredSnapshot', () => {
  test('writes to localStorage under the study-session key immediately', () => {
    writeStoredSnapshot(makeSnapshot())

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual(makeSnapshot())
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
    localStorage.setItem(STORAGE_KEY, '{not json')

    expect(readStoredSnapshot()).toBeUndefined()
  })
})

describe('readResumableDeckIds', () => {
  test('returns undefined when nothing was ever written', () => {
    expect(readResumableDeckIds()).toBeUndefined()
  })

  test('returns the deck ids of a current-version snapshot', () => {
    writeStoredSnapshot(makeSnapshot({ deck_ids: ['3', '4'] }))

    expect(readResumableDeckIds()).toEqual(['3', '4'])
  })

  test('clears and returns undefined for a v1 snapshot (no version)', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ deck_ids: ['1'], card_ids: [10] }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v2 snapshot even when it is otherwise current-shaped', () => {
    writeStoredSnapshot(makeSnapshot({ version: 2 }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v3 snapshot that scored in clips', () => {
    const score = { base: 0.2, fortune: 1, scored: [10], firings: [] }

    writeStoredSnapshot(makeSnapshot({ version: 3, score }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v4 snapshot scored under the old pass weight', () => {
    const score = { points: 20, fortune: 1, scored: [10], firings: [], history: [] }

    writeStoredSnapshot(makeSnapshot({ version: 4, score }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v5 snapshot that held its power-ups beside the score', () => {
    const score = { points: 20, fortune: 1, scored: [10], firings: [], history: [] }

    writeStoredSnapshot(makeSnapshot({ version: 5, score, loadout: [] }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v6 snapshot that held its score beside the record', () => {
    const score = { points: 20, fortune: 1, scored: [10] }

    writeStoredSnapshot(makeSnapshot({ version: 6, score, dealt: {}, target: 1 }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a v7 snapshot whose payout was converted from points', () => {
    writeStoredSnapshot(makeSnapshot({ version: 7, completed: true }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test.each([
    ['missing', undefined],
    ['not a list', 1],
    ['not ids', [null]]
  ])('clears a snapshot whose deck ids are %s', (_name, deck_ids) => {
    writeStoredSnapshot(makeSnapshot({ deck_ids }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('readResumableDeckIds — full parse', () => {
  test('clears a current-version snapshot whose round is malformed', () => {
    writeStoredSnapshot(makeSnapshot({ round: { score: 'broken' } }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  test('clears a current-version snapshot whose entries are malformed', () => {
    writeStoredSnapshot(makeSnapshot({ entries: [{ card_id: 'x' }] }))

    expect(readResumableDeckIds()).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('clearPersistedSession', () => {
  test('removes the localStorage key entirely, not just resets to a JSON "undefined" string', () => {
    writeStoredSnapshot(makeSnapshot())
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()

    clearPersistedSession()

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
