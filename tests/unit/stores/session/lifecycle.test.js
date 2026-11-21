import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { sessionEvents, setSignedInDestination } from '@/stores/session'
import { resolveSignedInDestination } from '@/stores/session/lifecycle'

describe('session-lifecycle', () => {
  const unsubscribers = []

  afterEach(() => {
    unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
    setSignedInDestination(() => null)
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

  describe('resolveSignedInDestination', () => {
    test('defaults to null', () => {
      expect(resolveSignedInDestination()).toBeNull()
    })

    test('returns what the registered resolver returns', () => {
      setSignedInDestination(() => '/deck/123')

      expect(resolveSignedInDestination()).toBe('/deck/123')
    })

    test('the latest resolver replaces the earlier one', () => {
      setSignedInDestination(() => '/a')
      setSignedInDestination(() => '/b')

      expect(resolveSignedInDestination()).toBe('/b')
    })
  })
})
