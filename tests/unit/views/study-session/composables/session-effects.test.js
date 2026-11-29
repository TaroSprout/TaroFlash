import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { readStoredSnapshot } from '@/composables/study-session'
import { useSessionPorts } from '@/views/study-session/composables/session-effects'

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

function makePorts() {
  const award = vi.fn()
  const exit = vi.fn()
  const ports = useSessionPorts({ award, exit })

  return { ports, award, exit }
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
  mockFlushDeckReviews.mockReset()
  mockCloseSessionMutate.mockReset().mockResolvedValue({ id: 's' })
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('api', () => {
  test('saveReview resolves to the saver outcome for the vars', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { ports } = makePorts()

    const outcome = await ports.api.saveReview(VARS)

    expect(saveMock).toHaveBeenCalledWith(VARS)
    expect(outcome).toBe('failed')
  })

  test('flushDeckReviews invalidates the given decks', () => {
    const { ports } = makePorts()

    ports.api.flushDeckReviews([3, 4])

    expect(mockFlushDeckReviews).toHaveBeenCalledWith([3, 4])
  })

  test('closeSession closes the given session and resolves with nothing', async () => {
    const { ports } = makePorts()

    const closed = await ports.api.closeSession('sess-close')

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith('sess-close')
    expect(closed).toBeUndefined()
  })

  test('closeSession rejects when the close fails', async () => {
    mockCloseSessionMutate.mockRejectedValueOnce(new Error('offline'))
    const { ports } = makePorts()

    await expect(ports.api.closeSession('s')).rejects.toThrow('offline')
  })
})

describe('storage', () => {
  test('write stores the snapshot', () => {
    const { ports } = makePorts()

    ports.storage.write({ version: 2, queue: [1] })

    expect(readStoredSnapshot()).toEqual({ version: 2, queue: [1] })
  })

  test('clear removes the stored snapshot', () => {
    sessionStorage.setItem('study-session', '{}')
    const { ports } = makePorts()

    ports.storage.clear()

    expect(sessionStorage.getItem('study-session')).toBeNull()
  })
})

describe('clock', () => {
  test('after fires once the delay passes, not before', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const { ports } = makePorts()

    ports.clock.after(1000, fn)
    vi.advanceTimersByTime(999)

    expect(fn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)

    expect(fn).toHaveBeenCalledOnce()
  })

  test('cancelling an after keeps it from firing', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const { ports } = makePorts()

    const cancel = ports.clock.after(1000, fn)
    cancel()
    vi.advanceTimersByTime(1000)

    expect(fn).not.toHaveBeenCalled()
  })
})

describe('random', () => {
  test('next draws from Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.42)
    const { ports } = makePorts()

    expect(ports.random.next()).toBe(0.42)
  })
})

describe('rewards and host', () => {
  test('award hands the effect to the given award sink', () => {
    const effect = { kind: 'award-hot-streak', recover: false }
    const { ports, award } = makePorts()

    ports.rewards.award(effect)

    expect(award).toHaveBeenCalledExactlyOnceWith(effect)
  })

  test('exit leaves through the given exit', () => {
    const { ports, exit } = makePorts()

    ports.host.exit()

    expect(exit).toHaveBeenCalledOnce()
  })
})

describe('notices', () => {
  test('saveFailed shows a non-blocking notice with no reload action', () => {
    const { ports } = makePorts()

    ports.notices.saveFailed()

    expect(mockNotice.error).toHaveBeenCalledWith('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
    const [, options] = mockNotice.error.mock.calls[0]
    expect(options.variant).toBeUndefined()
    expect(options.actions).toBeUndefined()
  })

  test('loadFailed shows the load error panel with a retry action', () => {
    const retry = vi.fn()
    const { ports } = makePorts()

    ports.notices.loadFailed(retry)

    const [message, options] = mockNotice.error.mock.calls[0]
    const action = options.actions.find((a) => a.label === 'notice.retry-label')
    expect(message).toBe('study-session.load-error')
    expect(options).toMatchObject({ subMessage: 'study-session.load-error-sub', variant: 'panel' })
    action.onClick()
    expect(retry).toHaveBeenCalledOnce()
  })
})
