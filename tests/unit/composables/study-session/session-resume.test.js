import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { useResumeStudySession } from '@/composables/study-session/session-resume'
import { withSetup } from '@tests/helpers/mount-composable'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { startMock, readResumableDeckIdsMock } = vi.hoisted(() => ({
  startMock: vi.fn(),
  readResumableDeckIdsMock: vi.fn()
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: startMock
}))

vi.mock('@/composables/study-session/session-persistence', () => ({
  readResumableDeckIds: (...args) => readResumableDeckIdsMock(...args)
}))

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('useResumeStudySession', () => {
  beforeEach(() => {
    startMock.mockReset()
    readResumableDeckIdsMock.mockReset()
  })

  test('does nothing when no resumable session exists', () => {
    readResumableDeckIdsMock.mockReturnValue(undefined)

    const { unmount } = withSetup(() => useResumeStudySession())

    expect(startMock).not.toHaveBeenCalled()
    unmount()
  })

  test('does nothing when the persisted session has an empty deck_ids list', () => {
    readResumableDeckIdsMock.mockReturnValue([])

    const { unmount } = withSetup(() => useResumeStudySession())

    expect(startMock).not.toHaveBeenCalled()
    unmount()
  })

  test('starts the study modal with the persisted deck_ids directly, no deck refetch', () => {
    readResumableDeckIdsMock.mockReturnValue([1, 2])

    const { unmount } = withSetup(() => useResumeStudySession())

    expect(startMock).toHaveBeenCalledWith('study-session', { deck_ids: [1, 2] })
    unmount()
  })
})
