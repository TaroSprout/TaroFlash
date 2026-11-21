import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { sessionEvents } from '@/stores/session'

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
})
