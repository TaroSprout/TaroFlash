import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { useSessionEffects, SUMMARY_HOLD_MS } from '@/views/study-session/composables/review-ledger'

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
  const runner = useSessionEffects({ dispatch })
  return { runner, dispatch, current }
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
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

describe('effects the runner does not own yet', () => {
  test.each([
    [{ kind: 'flush' }],
    [{ kind: 'close' }],
    [{ kind: 'award-clip', count: 5, recover: false }],
    [{ kind: 'award-bonus', level: 1, recover: false }]
  ])('ignores %o', (effect) => {
    const { runner, dispatch } = makeRunner()

    expect(runner.run([effect])).toBeUndefined()
    expect(dispatch).not.toHaveBeenCalled()
    expect(saveMock).not.toHaveBeenCalled()
  })
})
