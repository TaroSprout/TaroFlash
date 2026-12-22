import { startPowerUps } from '@shared/powerups'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { computed, shallowRef } from 'vue'
import { createEmptyCard, Rating, State } from 'ts-fsrs'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { snapshotOf } from '@/composables/study-session/session-snapshot'
import { viewOf } from '@/views/study-session/machine/session-view'
import {
  isEnding,
  lifecycleOf,
  nextId,
  recordOf
} from '@/composables/study-session/session-progress'
import { card } from '../../../fixtures/card'
import { mountSession } from '@tests/helpers/session-harness'
import { bankingScore, testRound } from '@tests/fixtures/study-session'
import { settleMicrotasks } from '@tests/helpers/settle'

const { saveMock } = vi.hoisted(() => ({
  saveMock: vi.fn().mockResolvedValue('saved')
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

const { mockFlushDeckReviews, mockCloseSessionMutate } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockCloseSessionMutate: vi.fn()
}))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useCloseStudySessionMutation: () => ({ mutateAsync: mockCloseSessionMutate }),
  useRecordRoundMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRunQuery: () => ({ refetch: vi.fn() })
}))

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: () => ({ refetch: vi.fn() }),
  useCardsByIdsQuery: () => ({ refetch: vi.fn() }),
  useSaveCardMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useDeleteCardsMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

const SESSION_ID = 'a1b2c3d4-0000-4000-8000-000000000000'

const IDENTITY = { session_id: SESSION_ID, deck_ids: ['1', '2'] }

const SNAPSHOT = { version: 11, ...IDENTITY, sides: {}, closed: false }

const OTHER_DECK_ID = 2

const BANKING = bankingScore()

const apps = []

function readsOf(presented) {
  const session = computed(() => presented.value.session)
  const view = computed(() => viewOf(presented.value))
  const record = computed(() => recordOf(session.value))
  const read = (key) => computed(() => view.value[key])

  return {
    record,
    state: computed(() => lifecycleOf(session.value)),
    is_ending: computed(() => isEnding(session.value)),
    next_card: computed(() => {
      const next_id = record.value ? nextId(record.value) : null

      return view.value.cards.find((card) => card.id === next_id)
    }),
    cards: read('cards'),
    active_card: read('active_card'),
    status: computed(() => session.value.status),
    results: computed(() => record.value?.entries.map((entry) => entry.result) ?? []),
    can_start: read('can_start'),
    loading: read('loading')
  }
}

function makeSession({ draft = (cards) => cards, loadout = [] } = {}) {
  const award = vi.fn()
  const persist = vi.fn()
  const presented = shallowRef(INITIAL)
  const store = readsOf(presented)
  const exits = []
  let mounted

  function adaptPorts({ bootstrap, cards = [], stored }) {
    return (real) => ({
      ...real,
      api: { ...real.api, fetchBootstrap: bootstrap, fetchCards: () => Promise.resolve(cards) },
      storage: {
        ...real.storage,
        read: () => stored,
        write: (snapshot) => {
          persist(snapshot)
          real.storage.write(snapshot)
        }
      }
    })
  }

  function connect(sources) {
    mounted = mountSession({
      deck_ids: IDENTITY.deck_ids,
      presented,
      rewards: {
        powerUps: () => ({ equipped: loadout, charges: {} }),
        settled: () => Promise.resolve(),
        award,
        spend: vi.fn(),
        grant: vi.fn()
      },
      adapt: adaptPorts(sources)
    })
    apps.push(mounted.app)
    exits.push(mounted.exit)
  }

  function bootstrapOf(cards) {
    return Promise.resolve({
      decks: [],
      cards,
      top_up: [],
      run: { stage: 1, tier: 0, moons: [], rounds: [] }
    })
  }

  async function seed(cards) {
    const drafted = draft(cards)
    connect({ bootstrap: () => bootstrapOf(drafted) })
    await settleMicrotasks()
  }

  async function restore(cards, persisted) {
    const { score, target, dealt, powerups, ...rest } = persisted
    const stored = { ...SNAPSHOT, round: testRound({ score, target, dealt, powerups }), ...rest }
    connect({
      bootstrap: () => bootstrapOf([]),
      cards: cards.map((row) => ({ ...row, id: String(row.id) })),
      stored
    })
    await settleMicrotasks()
  }

  async function failLoad() {
    connect({ bootstrap: () => Promise.reject(new Error('offline')) })
    await settleMicrotasks()
  }

  function send(input) {
    mounted?.dispatch(input)
  }

  function intend(intent) {
    send({ type: 'intent', intent })
  }

  async function edit(side, text) {
    intend({ kind: 'edit' })
    intend({ kind: 'edit-face', side, text })
    await flushPromises()
    intend({ kind: 'stop-edit' })
  }

  const session = {
    seed,
    restore,
    failLoad,
    dispose: () => apps.at(-1).unmount(),
    start: () => {
      intend({ kind: 'deal' })
      intend({ kind: 'start' })
      send({ type: 'deal-in-done' })
      send({ type: 'flip-in-done' })
    },
    leave: () => intend({ kind: 'leave' }),
    drop: (card_id) => send({ type: 'cards-moved', card_ids: [card_id], deck_id: OTHER_DECK_ID }),
    edit,
    review: (rating) => mounted?.grade(rating),
    finishWithClips: () => mounted?.finishWithClips(),
    finishWithoutClips: () => mounted?.finishWithoutClips(),
    exited: () => exits.at(-1)
  }
  return { session, store, persist, award }
}

async function reviewedSession() {
  const made = await startedSession()
  made.session.review(Rating.Good)
  await flushPromises()

  return made
}

async function startedSession(card_ids = [1001, 1002]) {
  const made = makeSession()
  await made.session.seed(card_ids.map((id) => makeCard({ id, deck_id: 1 })))
  made.session.start()
  made.persist.mockClear()
  return made
}

function makeCard(overrides = {}) {
  return card.one({ overrides: { review: null, ...overrides } })
}

function passedResult(card_id) {
  return { card_id, is_new: true, before_interval: 0, after_interval: 1, lapses: 0, passed: true }
}

function savedEntry(card_id, overrides = {}) {
  const result = { ...passedResult(card_id), ...overrides }

  return { card_id, result, review: {}, prior: {}, save: 'saved' }
}

function stateOf(store, card_id) {
  return store.cards.value.find((c) => String(c.id) === String(card_id)).state
}

beforeEach(() => {
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(SESSION_ID)
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
  mockFlushDeckReviews.mockClear()
  mockCloseSessionMutate.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  while (apps.length > 0) apps.pop().unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('lifecycle', () => {
  test('is loading, on the cover, with the start disabled, before any seed', async () => {
    const { store } = makeSession()

    expect(store.state.value).toBe('loading')
    expect(store.loading.value).toBe(true)
    expect(store.can_start.value).toBe(false)
  })

  test('a failed load stops loading but keeps the start disabled on the cover', async () => {
    const { session, store } = makeSession()

    await session.failLoad()

    expect(store.state.value).toBe('loading')
    expect(store.loading.value).toBe(false)
    expect(store.can_start.value).toBe(false)
    expect(mockNotice.error).toHaveBeenCalledWith(
      'study-session.load-error',
      expect.objectContaining({ variant: 'panel' })
    )
  })

  test('a seed with cards lands on the cover, ready to start', async () => {
    const { session, store } = makeSession()

    await session.seed([makeCard({ deck_id: 1 })])

    expect(store.state.value).toBe('cover')
    expect(store.can_start.value).toBe(true)
  })

  test('an empty seed releases the session and exits', async () => {
    const { session, store } = makeSession()

    await session.seed([])

    expect(store.status.value).toBe('released')
    expect(session.exited()).toHaveBeenCalledOnce()
  })

  test('start moves the cover into studying', async () => {
    const { session, store } = makeSession()
    await session.seed([makeCard({ deck_id: 1 })])

    session.start()

    expect(store.state.value).toBe('studying')
  })

  test('reviewing the last card reaches the summary once its save settles', async () => {
    const { session, store } = await startedSession([1001])

    session.review(Rating.Good)
    await flushPromises()

    expect(store.state.value).toBe('summary')
  })

  test('a finish that banks clips stays on the summary and does not exit', async () => {
    const { session, store, award } = await startedSession([1001, 1002])

    session.finishWithClips()
    await flushPromises()

    expect(store.state.value).toBe('summary')
    expect(store.record.value.round.score.points).toBeGreaterThan(0)
    expect(award).toHaveBeenCalled()
    expect(session.exited()).not.toHaveBeenCalled()
  })

  test('a finish that banks no clips flushes, closes, and shows the payout', async () => {
    const { session, store, award } = await startedSession([1001, 1002])

    session.finishWithoutClips()
    await flushPromises()

    expect(store.state.value).toBe('summary')
    expect(award).not.toHaveBeenCalled()
    expect(mockFlushDeckReviews).toHaveBeenCalled()
    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
    expect(session.exited()).not.toHaveBeenCalled()
  })

  test.each([
    ['completed', { queue: [1], entries: [], completed: true, score: BANKING }, 'summary'],
    [
      'with nothing left unreviewed',
      { queue: [1], entries: [savedEntry(1)], completed: false, score: BANKING },
      'summary'
    ],
    ['mid-session', { queue: [1], entries: [], completed: false }, 'studying']
  ])('a restore %s lands on %s', async (_name, persisted, expected) => {
    const { session, store } = makeSession()

    await session.restore([makeCard({ id: 1, deck_id: 1 })], persisted)

    expect(store.state.value).toBe(expected)
  })

  test('a restore of a completed session that banks no clips shows the payout', async () => {
    const { session, store } = makeSession()

    await session.restore([makeCard({ id: 1, deck_id: 1 })], {
      queue: [1],
      entries: [savedEntry(1)],
      completed: true
    })

    expect(store.state.value).toBe('summary')
    expect(session.exited()).not.toHaveBeenCalled()
  })

  test('dispatching before any seed changes nothing', async () => {
    const { session, store, persist } = makeSession()

    expect(session.start()).toBeUndefined()
    expect(store.record.value).toBeNull()
    expect(persist).not.toHaveBeenCalled()
  })
})

describe('seeding', () => {
  test('keeps every card, including one not yet due', async () => {
    const { session, store } = makeSession()
    const future_due = card.one({ traits: 'with_not_due_review', overrides: { deck_id: 1 } })
    const due = card.one({ traits: 'with_due_review', overrides: { deck_id: 1 } })

    await session.seed([future_due, due])

    const ids = store.cards.value.map((c) => c.id)

    expect(ids.sort((a, b) => a - b)).toEqual([future_due.id, due.id].sort((a, b) => a - b))
  })

  test('queues the cards in the order the draft returns', async () => {
    const { session, store } = makeSession({
      draft: (cards) => [...cards].reverse()
    })
    const cards = Array.from({ length: 8 }, (_, i) => makeCard({ id: 2000 + i, deck_id: 1 }))

    await session.seed(cards)

    expect(store.cards.value.map((c) => c.id)).toEqual(cards.map((c) => c.id).reverse())
  })
})

describe('position reads', () => {
  test('read 0 / the second card before any review', async () => {
    const { store } = await startedSession([1001, 1002])

    expect(store.active_card.value?.id).toBe(1001)
    expect(store.next_card.value?.id).toBe(1002)
  })

  test('read fresh after one review', async () => {
    const { session, store } = await startedSession([1004, 1005])

    session.review(Rating.Good)

    expect(store.active_card.value?.id).toBe(1005)
    expect(store.next_card.value).toBeUndefined()
  })
})

describe('persist — writes after every record change', () => {
  test.each([
    ['a seed', ({ session }) => session.seed([makeCard({ deck_id: 1 })])],
    [
      'a restore',
      ({ session }) =>
        session.restore([makeCard({ id: 1, deck_id: 1 })], {
          queue: [1],
          entries: [],
          completed: false
        })
    ]
  ])('%s', async (_name, act) => {
    const made = makeSession()

    await act(made)

    expect(made.persist).toHaveBeenCalled()
  })

  test('a review', async () => {
    const { session, persist } = await startedSession()

    session.review(Rating.Good)

    expect(persist).toHaveBeenCalled()
  })

  test('a drop', async () => {
    const { session, persist } = await startedSession()

    session.drop(1001)

    expect(persist).toHaveBeenCalled()
  })
})

describe('saving', () => {
  test('the save carries card_id, deck_id, card, log, play and session_id', async () => {
    const { session } = makeSession()
    await session.seed([makeCard({ id: 502, deck_id: 2 })])
    session.start()

    session.review(Rating.Good)

    expect(saveMock).toHaveBeenCalledWith({
      card_id: 502,
      deck_id: 2,
      card: expect.any(Object),
      log: expect.any(Object),
      play: expect.any(Object),
      session_id: SESSION_ID
    })
  })

  test('a rated card stays pending until its save confirms, and is snapshotted as pending', async () => {
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession([541, 542])

    session.review(Rating.Good)

    expect(stateOf(store, 541)).toBe('pending')
    expect(snapshotOf(store.record.value).entries).toEqual([
      expect.objectContaining({ card_id: 541, save: 'pending' })
    ])
  })

  test('a refresh before a save confirms keeps its pass and never serves the card again', async () => {
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const cards = [543, 544, 545].map((id) => makeCard({ id, deck_id: 1 }))
    const live = await startedSession(cards.map((c) => c.id))
    live.session.review(Rating.Good)
    const snapshot = snapshotOf(live.store.record.value)

    const { session, store } = makeSession()
    await session.restore(cards, snapshot)
    session.start()

    expect(stateOf(store, 543)).toBe('failed')
    expect(store.active_card.value?.id).toBe('544')
    expect(store.next_card.value?.id).toBe('545')
    expect(store.results.value.map((r) => r.card_id)).toEqual(['543'])
    expect(store.record.value.round.score).toEqual(snapshot.round.score)
    expect(store.record.value.round.score.points).toBeGreaterThan(0)

    session.review(Rating.Good)
    session.review(Rating.Good)
    await flushPromises()

    expect(store.state.value).toBe('summary')
    expect(store.results.value.filter((r) => r.card_id === '543')).toHaveLength(1)
  })

  test('re-rating a card re-served on resume keeps a single result for it', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({ id: 551, deck_id: 1 })
    const c2 = makeCard({ id: 552, deck_id: 1 })
    await session.restore([c1, c2], {
      queue: [c1.id, c2.id],
      entries: [savedEntry(c2.id)],
      completed: false
    })

    expect(store.active_card.value?.id).toBe(String(c1.id))
    session.start()
    session.review(Rating.Good)

    expect(store.results.value.filter((r) => r.card_id === String(c1.id))).toHaveLength(1)
  })

  test('holds the summary until a slow save resolves, then opens it', async () => {
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { session, store } = await startedSession([561])

    session.review(Rating.Good)
    await flushPromises()

    expect(store.state.value).toBe('studying')

    resolveSave('saved')
    await flushPromises()

    expect(store.state.value).toBe('summary')
    expect(stateOf(store, 561)).toBe('saved')
  })

  test('a failed save notifies, keeps its points and never serves the card again', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { session, store } = await startedSession([1021, 1022, 1023])

    session.review(Rating.Good)
    const scored = store.record.value.round.score
    await flushPromises()

    expect(mockNotice.error).toHaveBeenCalledWith('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
    expect(stateOf(store, 1021)).toBe('failed')
    expect(store.record.value.round.score).toEqual(scored)
    expect(scored.points).toBeGreaterThan(0)
    expect(store.active_card.value?.id).toBe(1022)
    expect(store.next_card.value?.id).toBe(1023)

    session.review(Rating.Good)
    session.review(Rating.Good)
    await flushPromises()

    expect(store.state.value).toBe('summary')
    expect(store.results.value.filter((r) => r.card_id === 1021)).toEqual([
      expect.objectContaining({ rating: Rating.Good })
    ])
  })

  test('force-fails a still-pending save at the 1s summary deadline', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession([571])

    session.review(Rating.Good)
    await vi.advanceTimersByTimeAsync(1000)

    expect(store.state.value).toBe('summary')
    expect(stateOf(store, 571)).toBe('failed')
    expect(store.results.value.some((r) => r.card_id === 571)).toBe(true)
  })
})

describe('restoring', () => {
  test('rebuilds a reviewed card from the fetched card, not a stub', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({
      id: 601,
      deck_id: 1,
      back_text: 'Full back text',
      back_image_path: 'img.png'
    })
    const c2 = makeCard({ id: 602, deck_id: 1 })

    await session.restore([c1, c2], {
      queue: [c1.id, c2.id],
      entries: [savedEntry(c1.id)],
      completed: false
    })

    expect(store.cards.value.find((c) => c.id === String(c1.id))).toMatchObject({
      state: 'saved',
      back_text: 'Full back text',
      back_image_path: 'img.png'
    })
  })

  test('never re-serves a durably saved card', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({ id: 605, deck_id: 1 })
    const c2 = makeCard({ id: 606, deck_id: 1 })
    await session.restore([c1, c2], {
      queue: [c1.id, c2.id],
      entries: [savedEntry(c1.id, { passed: false })],
      completed: false
    })

    expect(store.active_card.value?.id).toBe(String(c2.id))
    expect(stateOf(store, c1.id)).toBe('saved')

    session.start()
    session.review(Rating.Good)
    await flushPromises()

    expect(store.state.value).toBe('summary')
  })

  test('keeps the loadout the session started with, not the one equipped now', async () => {
    const { session, store, persist } = makeSession({ loadout: ['steady_hand'] })
    const c1 = makeCard({ id: 609, deck_id: 1 })
    const c2 = makeCard({ id: 610, deck_id: 1 })

    await session.restore([c1, c2], {
      queue: [c1.id, c2.id],
      entries: [savedEntry(c1.id)],
      completed: false,
      powerups: startPowerUps(['beginners_luck'], {})
    })
    session.start()
    session.review(Rating.Good)
    await flushPromises()

    expect(store.record.value.round.powerups.equipped).toEqual(['beginners_luck'])
    expect(persist.mock.calls.at(-1)[0].round.powerups.equipped).toEqual(['beginners_luck'])
  })

  test('drops a persisted id the fetch did not return', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({ id: 603, deck_id: 1 })

    await session.restore([c1], { queue: [c1.id, 999], entries: [], completed: false })

    expect(store.cards.value.map((c) => c.id)).toEqual([String(c1.id)])
  })

  test('excludes a fetched card the snapshot never queued', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({ id: 607, deck_id: 1 })
    const leaked = makeCard({ id: 608, deck_id: 1 })

    await session.restore([c1, leaked], { queue: [c1.id], entries: [], completed: false })

    expect(store.cards.value.map((c) => c.id)).toEqual([String(c1.id)])
  })
})

describe('dropping', () => {
  test('dropping the active card serves the next one', async () => {
    const { session, store } = makeSession()
    await session.seed([makeCard({ id: 701, deck_id: 1 }), makeCard({ id: 702, deck_id: 1 })])

    session.drop(701)

    expect(store.active_card.value?.id).toBe(702)
  })

  test('dropping the last card of an answered session that banks no clips shows the payout', async () => {
    const { session, store, award } = await startedSession([703, 704])
    session.review(Rating.Again)
    await flushPromises()

    session.drop(704)

    expect(store.state.value).toBe('summary')
    expect(store.active_card.value).toBeUndefined()
    expect(award).not.toHaveBeenCalled()
    expect(session.exited()).not.toHaveBeenCalled()
  })

  test('dropping the last card before any answer exits without closing the session', async () => {
    const { session, store } = makeSession()
    await session.seed([makeCard({ id: 705, deck_id: 1 })])

    session.drop(705)

    expect(store.status.value).toBe('released')
    expect(session.exited()).toHaveBeenCalledOnce()
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })
})

describe('leave', () => {
  test('with nothing in flight reaches the summary before it persists', async () => {
    const { session, store, persist } = await reviewedSession()
    let state_seen_by_persist
    persist.mockImplementation(() => (state_seen_by_persist = store.state.value))

    session.leave()

    expect(store.state.value).toBe('summary')
    expect(state_seen_by_persist).toBe('summary')
  })

  test('with a save in flight holds, then force-fails it at the 1s deadline', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession()

    session.review(Rating.Good)
    session.leave()
    await vi.advanceTimersByTimeAsync(999)

    expect(store.state.value).toBe('studying')

    await vi.advanceTimersByTimeAsync(1)

    expect(store.state.value).toBe('summary')
    expect(stateOf(store, 1001)).toBe('failed')
  })

  test('unmounting during the hold cancels it', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession()

    session.review(Rating.Good)
    session.leave()
    session.dispose()
    await vi.advanceTimersByTimeAsync(1000)

    expect(store.state.value).toBe('studying')
    expect(stateOf(store, 1001)).toBe('pending')
  })

  test('a refresh during the hold restores into the summary, closing it without a live bonus', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const cards = [1041, 1042].map((id) => makeCard({ id, deck_id: 1 }))
    const live = await startedSession(cards.map((c) => c.id))
    live.session.review(Rating.Good)
    live.session.leave()
    const snapshot = snapshotOf(live.store.record.value)
    mockCloseSessionMutate.mockClear()

    const { session, store, award } = makeSession()
    await session.restore(cards, snapshot)

    expect(store.state.value).toBe('summary')
    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
    expect(award).not.toHaveBeenCalled()
  })

  test('ignores reviews while holding for pending saves', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession([1011, 1012, 1013])

    session.review(Rating.Good)
    session.leave()
    session.review(Rating.Good)

    expect(store.active_card.value?.id).toBe(1012)
    expect(stateOf(store, 1012)).toBe('unreviewed')
    expect(saveMock).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(1000)
  })

  test('is_ending is true only while holding for pending saves', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession()

    expect(store.is_ending.value).toBe(false)

    session.review(Rating.Good)
    session.leave()

    expect(store.is_ending.value).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.is_ending.value).toBe(false)
  })

  test('a card dropped while holding leaves without re-entering the finish', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store } = await startedSession([1031, 1032, 1033])

    session.review(Rating.Good)
    session.leave()
    session.drop(1032)

    expect(store.cards.value.map((c) => c.id)).toEqual([1031, 1033])
    expect(store.results.value.some((r) => r.card_id === 1032)).toBe(false)
    expect(store.state.value).toBe('studying')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.state.value).toBe('summary')
    expect(store.cards.value.map((c) => c.id)).toEqual([1031, 1033])
    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('a second leave during the hold is safe', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { session, store, persist } = await startedSession()

    session.review(Rating.Good)
    session.leave()
    persist.mockClear()
    session.leave()

    expect(persist).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.state.value).toBe('summary')
  })
})

describe('closing the session', () => {
  test('never closes on the cover or while studying', async () => {
    const { session, store } = await startedSession([1111, 1112])

    session.review(Rating.Good)

    expect(store.state.value).toBe('studying')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })

  test('closes once on a natural finish once its saves confirm', async () => {
    const { session } = await startedSession([1101, 1102])

    session.review(Rating.Good)
    session.review(Rating.Good)
    await flushPromises()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('closes once after the hold for pending saves, not before', async () => {
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { session } = await startedSession([1121])

    session.review(Rating.Good)
    await flushPromises()

    expect(mockCloseSessionMutate).not.toHaveBeenCalled()

    resolveSave('saved')
    await flushPromises()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('closes once on leave, with the summary already set', async () => {
    const { session, store } = await reviewedSession()
    let state_seen
    mockCloseSessionMutate.mockImplementationOnce(async () => {
      state_seen = store.state.value
    })

    session.leave()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
    expect(state_seen).toBe('summary')
  })

  test('never closes a session whose seed is empty', async () => {
    const { session } = makeSession()

    await session.seed([])

    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })

  test('a restore into a confirmed-closed session flushes the decks without closing', async () => {
    const { session } = makeSession()
    const c1 = makeCard({ id: 1131, deck_id: 1 })

    await session.restore([c1], { queue: [c1.id], entries: [], completed: true, closed: true })

    expect(mockFlushDeckReviews).toHaveBeenCalledExactlyOnceWith(['1', '2'])
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })

  test('a restore into a completed session that never confirmed closing closes it again', async () => {
    const { session } = makeSession()
    const c1 = makeCard({ id: 1132, deck_id: 1 })

    await session.restore([c1], { queue: [c1.id], entries: [], completed: true, closed: false })

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
  })

  test('a confirmed close marks the record closed and persists it', async () => {
    const { session, store, persist } = await reviewedSession()
    persist.mockClear()

    session.leave()
    await flushPromises()

    expect(store.record.value.closed).toBe(true)
    expect(persist).toHaveBeenCalledTimes(2)
  })

  test('a failed close leaves the record unclosed', async () => {
    mockCloseSessionMutate.mockRejectedValueOnce(new Error('offline'))
    const { session, store } = await reviewedSession()

    session.leave()
    await flushPromises()

    expect(store.record.value.closed).toBe(false)
  })

  test('a live end flushes the decks and closes the session', async () => {
    const { session } = await reviewedSession()

    session.leave()

    expect(mockFlushDeckReviews).toHaveBeenCalledWith(['1', '2'])
    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
  })

  test('closes once when a restore has nothing left unreviewed, even if not completed', async () => {
    const { session } = makeSession()
    const c1 = makeCard({ id: 1141, deck_id: 1 })

    await session.restore([c1], { queue: [c1.id], entries: [savedEntry(c1.id)], completed: false })

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
  })

  test('does not close when a restore resumes mid-session', async () => {
    const { session, store } = makeSession()
    const c1 = makeCard({ id: 1151, deck_id: 1 })

    await session.restore([c1], { queue: [c1.id], entries: [], completed: false })

    expect(store.state.value).toBe('studying')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })
})

describe('awards', () => {
  function cardIds(count, from) {
    return Array.from({ length: count }, (_, index) => from + index)
  }

  beforeEach(() => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('s1')
  })

  test('hands no award to the award runner mid-session', async () => {
    const { session, award } = await startedSession(cardIds(6, 1301))

    for (let index = 0; index < 5; index++) session.review(Rating.Good)

    expect(award).not.toHaveBeenCalled()
  })

  test('hands each banked bonus to the award runner once the session ends', async () => {
    const { session, award } = await startedSession(cardIds(5, 1311))

    for (let index = 0; index < 5; index++) session.review(Rating.Good)
    await flushPromises()

    expect(award.mock.calls).toEqual([
      [{ kind: 'bank-score', key: 'study.round_cleared', clips: 10, session_id: 's1' }],
      [{ kind: 'bank-score', key: 'study.clean_sweep', clips: 10, session_id: 's1' }],
      [{ kind: 'bank-score', key: 'study.score_ladder', clips: 10, session_id: 's1' }]
    ])
  })

  test('hands no award on a live end below one whole clip', async () => {
    const now = new Date()
    const review = {
      ...createEmptyCard(now),
      state: State.Review,
      stability: 100,
      difficulty: 1,
      reps: 3,
      last_review: now
    }
    const { session, award } = makeSession()
    await session.seed([
      makeCard({ id: 1331, deck_id: 1, review }),
      makeCard({ id: 1332, deck_id: 1 })
    ])
    session.start()

    session.review(Rating.Again)
    await flushPromises()
    session.leave()

    expect(award).not.toHaveBeenCalled()
  })
})

describe('editing a card', () => {
  test('patches the card and the active card', async () => {
    const { session, store } = makeSession()
    await session.seed([makeCard({ id: 801, deck_id: 1 })])
    session.start()

    await session.edit('front', 'Updated')

    expect(store.cards.value[0].front_text).toBe('Updated')
    expect(store.active_card.value?.front_text).toBe('Updated')
  })

  test('rating a card after an edit does not re-serve it and counts it as reviewed', async () => {
    const { session, store } = await startedSession([1201, 1202])

    await session.edit('front', 'Edited')
    session.review(Rating.Good)

    expect(store.active_card.value?.id).toBe(1202)
    expect(stateOf(store, 1201)).toBe('pending')
  })

  test('the active card is the queue entry, so an edit shows on both', async () => {
    const { session, store } = makeSession()
    await session.seed([makeCard({ id: 1211, deck_id: 1 })])
    session.start()

    await session.edit('front', 'Edited')

    expect(store.active_card.value).toBe(store.cards.value[0])
    expect(store.active_card.value.front_text).toBe('Edited')
  })
})
