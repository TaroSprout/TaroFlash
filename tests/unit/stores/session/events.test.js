import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { sessionEvents } from '@/stores/session'
import { announceSigningOut } from '@/stores/session/events'

describe('session-events', () => {
  const unsubscribers = []

  afterEach(() => {
    unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
  })

  test('each event only runs its own handlers', () => {
    const signedIn = vi.fn()
    const reset = vi.fn()
    const newAccount = vi.fn()
    unsubscribers.push(
      sessionEvents.signedIn.on(signedIn),
      sessionEvents.reset.on(reset),
      sessionEvents.newAccount.on(newAccount)
    )

    sessionEvents.reset.emit()

    expect(reset).toHaveBeenCalledOnce()
    expect(signedIn).not.toHaveBeenCalled()
    expect(newAccount).not.toHaveBeenCalled()
  })

  describe('announceSigningOut', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    test('settles at once when nothing listens', async () => {
      vi.useFakeTimers()
      const done = vi.fn()

      announceSigningOut().then(done)
      await flushPromises()

      expect(done).toHaveBeenCalledOnce()
    })

    test('waits for a listener that is still working', async () => {
      let release
      unsubscribers.push(
        sessionEvents.signingOut.on(
          () =>
            new Promise((resolve) => {
              release = resolve
            })
        )
      )
      const done = vi.fn()

      announceSigningOut().then(done)
      await flushPromises()
      expect(done).not.toHaveBeenCalled()

      release()
      await flushPromises()
      expect(done).toHaveBeenCalledOnce()
    })

    test('stops waiting after 2 seconds on a listener that never settles', async () => {
      vi.useFakeTimers()
      unsubscribers.push(sessionEvents.signingOut.on(() => new Promise(() => {})))
      const done = vi.fn()

      announceSigningOut().then(done)
      await vi.advanceTimersByTimeAsync(1_999)
      expect(done).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      expect(done).toHaveBeenCalledOnce()
    })

    test('leaves no cap timer pending once listeners settle first', async () => {
      vi.useFakeTimers()
      unsubscribers.push(sessionEvents.signingOut.on(() => Promise.resolve()))

      await announceSigningOut()

      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
