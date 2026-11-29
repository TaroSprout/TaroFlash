import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import {
  useSessionEffects,
  SUMMARY_HOLD_MS
} from '@/views/study-session/composables/session-effects'

const { saveMock } = vi.hoisted(() => ({ saveMock: vi.fn() }))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

const { mockFlushDeckReviews, mockCloseSessionMutate } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockCloseSessionMutate: vi.fn()
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useCloseStudySessionMutation: () => ({ mutateAsync: mockCloseSessionMutate })
}))

const VARS = { card_id: 1, deck_id: 1, card: {}, log: {}, session_id: 's' }

function entry(card_id, save) {
  return { card_id, result: { card_id, passed: true }, review: { difficulty: 1 }, save }
}

function makeRecord(overrides = {}) {
  return {
    session_id: 's',
    deck_ids: [1],
    queue: [1, 2],
    phase: 'studying',
    entries: [entry(1, 'pending')],
    ...overrides
  }
}

function makeRunner(record = makeRecord()) {
  const current = { record }
  const dispatch = vi.fn((step) => {
    current.record = step(current.record).record
  })
  const award = vi.fn()
  const announce = vi.fn()
  const runner = useSessionEffects({ dispatch, record: () => current.record, award, announce })
  return { runner, dispatch, current, award, announce }
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
  mockFlushDeckReviews.mockReset()
  mockCloseSessionMutate.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('save', () => {
  test('hands the vars to the saver', async () => {
    const { runner } = makeRunner()

    await runner.run([{ kind: 'save', vars: VARS }])

    expect(saveMock).toHaveBeenCalledWith(VARS)
  })

  test('a confirmed save dispatches the pending entry to saved', async () => {
    const { runner, current } = makeRunner()

    await runner.run([{ kind: 'save', vars: VARS }])

    expect(current.record.entries[0].save).toBe('saved')
  })

  test('a failed save dispatches the pending entry to failed', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { runner, current } = makeRunner()

    await runner.run([{ kind: 'save', vars: VARS }])

    expect(current.record.entries[0].save).toBe('failed')
  })

  test('a late outcome for an entry that is no longer pending leaves the record alone', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const record = makeRecord({ entries: [entry(1, 'saved')] })
    const { runner, current } = makeRunner(record)

    await runner.run([{ kind: 'save', vars: VARS }])

    expect(current.record).toBe(record)
  })

  test('returns no promise when the effects carry no save', () => {
    const { runner } = makeRunner()

    expect(runner.run([])).toBeUndefined()
  })
})

describe('notify-save-failed', () => {
  test('shows a non-blocking notice with no reload action', () => {
    const { runner } = makeRunner()

    runner.run([{ kind: 'notify-save-failed', card_id: 1 }])

    expect(mockNotice.error).toHaveBeenCalledWith('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
    const [, options] = mockNotice.error.mock.calls[0]
    expect(options.variant).toBeUndefined()
    expect(options.actions).toBeUndefined()
  })
})

describe('hold', () => {
  test('dispatches holdExpired once the summary deadline passes, not before', async () => {
    vi.useFakeTimers()
    const { runner, dispatch, current } = makeRunner(makeRecord({ phase: 'ending' }))

    runner.run([{ kind: 'hold' }])
    await vi.advanceTimersByTimeAsync(SUMMARY_HOLD_MS - 1)

    expect(dispatch).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)

    expect(current.record.phase).toBe('summary')
    expect(current.record.entries[0].save).toBe('failed')
  })

  test('a hold that outlives the ending is a no-op', async () => {
    vi.useFakeTimers()
    const record = makeRecord({ phase: 'summary', entries: [entry(1, 'saved')] })
    const { runner, current } = makeRunner(record)

    runner.run([{ kind: 'hold' }])
    await vi.advanceTimersByTimeAsync(SUMMARY_HOLD_MS)

    expect(current.record).toBe(record)
  })
})

describe('flush', () => {
  test("invalidates every one of the record's decks", () => {
    const { runner } = makeRunner(makeRecord({ deck_ids: [3, 4] }))

    runner.run([{ kind: 'flush' }])

    expect(mockFlushDeckReviews).toHaveBeenCalledWith([3, 4])
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })
})

describe('close', () => {
  test("closes the record's session", () => {
    const { runner } = makeRunner(makeRecord({ session_id: 'sess-close' }))

    runner.run([{ kind: 'close' }])

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith('sess-close')
  })

  test('a confirmed close dispatches the record to closed', async () => {
    const { runner, current } = makeRunner(makeRecord({ closed: false }))

    runner.run([{ kind: 'close' }])
    await flushPromises()

    expect(current.record.closed).toBe(true)
  })

  test('a failed close dispatches nothing', async () => {
    mockCloseSessionMutate.mockRejectedValueOnce(new Error('offline'))
    const { runner, dispatch } = makeRunner(makeRecord({ closed: false }))

    runner.run([{ kind: 'close' }])
    await flushPromises()

    expect(dispatch).not.toHaveBeenCalled()
  })

  test.each([[{ kind: 'flush' }], [{ kind: 'close' }]])(
    'does nothing for %o before the record exists',
    (effect) => {
      const { runner, current } = makeRunner()
      current.record = null

      runner.run([effect])

      expect(mockFlushDeckReviews).not.toHaveBeenCalled()
      expect(mockCloseSessionMutate).not.toHaveBeenCalled()
    }
  )
})

describe('awards', () => {
  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }],
    [{ kind: 'award-close-call', ordinal: 1, recover: true }],
    [{ kind: 'award-hot-streak', recover: false }]
  ])('hands %o to the award runner without dispatching', (effect) => {
    const { runner, dispatch, award } = makeRunner()

    expect(runner.run([effect])).toBeUndefined()
    expect(award).toHaveBeenCalledExactlyOnceWith(effect)
    expect(dispatch).not.toHaveBeenCalled()
    expect(saveMock).not.toHaveBeenCalled()
  })

  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }],
    [{ kind: 'award-close-call', ordinal: 1, recover: true }],
    [{ kind: 'award-hot-streak', recover: false }]
  ])('hands %o to the announcer after the award runner', (effect) => {
    const { runner, award, announce } = makeRunner()

    runner.run([effect])

    expect(announce).toHaveBeenCalledExactlyOnceWith(effect)
    expect(award.mock.invocationCallOrder[0]).toBeLessThan(announce.mock.invocationCallOrder[0])
  })

  test('hands nothing to the award runner or announcer for other effects', () => {
    const { runner, award, announce } = makeRunner()

    runner.run([{ kind: 'flush' }, { kind: 'close' }])

    expect(award).not.toHaveBeenCalled()
    expect(announce).not.toHaveBeenCalled()
  })
})
