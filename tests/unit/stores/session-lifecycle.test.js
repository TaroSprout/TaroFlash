import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import {
  onNewAccount,
  onSessionReset,
  onSessionSignedIn,
  resolveSignedInDestination,
  runNewAccountHandlers,
  runSessionResetHandlers,
  runSignedInHandlers,
  setSignedInDestination
} from '@/stores/session-lifecycle'

const registrars = [
  ['onSessionSignedIn', onSessionSignedIn, runSignedInHandlers],
  ['onSessionReset', onSessionReset, runSessionResetHandlers],
  ['onNewAccount', onNewAccount, runNewAccountHandlers]
]

describe('session-lifecycle', () => {
  const unsubscribers = []

  afterEach(() => {
    unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
    setSignedInDestination(() => null)
  })

  describe.each(registrars)('%s', (_name, register, run) => {
    test('runs handlers in registration order', () => {
      const order = []
      unsubscribers.push(register(() => order.push('first')))
      unsubscribers.push(register(() => order.push('second')))
      unsubscribers.push(register(() => order.push('third')))

      run()

      expect(order).toEqual(['first', 'second', 'third'])
    })

    test('runs handlers synchronously', () => {
      const handler = vi.fn()
      unsubscribers.push(register(handler))

      run()

      expect(handler).toHaveBeenCalledOnce()
    })

    test('stops running a handler once it unsubscribes, leaving the others', () => {
      const removed = vi.fn()
      const kept = vi.fn()
      const unsubscribe = register(removed)
      unsubscribers.push(register(kept))

      unsubscribe()
      run()

      expect(removed).not.toHaveBeenCalled()
      expect(kept).toHaveBeenCalledOnce()
    })

    test('unsubscribing twice is harmless', () => {
      const kept = vi.fn()
      const unsubscribe = register(vi.fn())
      unsubscribers.push(register(kept))

      unsubscribe()
      unsubscribe()
      run()

      expect(kept).toHaveBeenCalledOnce()
    })

    test('running with no handlers does nothing', () => {
      expect(() => run()).not.toThrow()
    })
  })

  test('each registry only runs its own handlers', () => {
    const signedIn = vi.fn()
    const reset = vi.fn()
    const newAccount = vi.fn()
    unsubscribers.push(onSessionSignedIn(signedIn), onSessionReset(reset), onNewAccount(newAccount))

    runSessionResetHandlers()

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
