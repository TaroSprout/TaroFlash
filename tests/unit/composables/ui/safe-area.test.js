import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, isReadonly } from 'vue'

const { mockBottomChromeCover, mockStop } = vi.hoisted(() => ({
  mockBottomChromeCover: vi.fn(),
  mockStop: vi.fn()
}))

vi.mock('@/platform/safe-area', () => ({ bottomChromeCover: mockBottomChromeCover }))

describe('useBottomChromeCover', () => {
  let useBottomChromeCover
  let scopes = []

  beforeEach(async () => {
    vi.resetModules()
    mockStop.mockReset()
    mockBottomChromeCover.mockReset().mockReturnValue(mockStop)
    ;({ useBottomChromeCover } = await import('@/composables/ui/safe-area'))
  })

  afterEach(() => {
    scopes.forEach((scope) => scope.stop())
    scopes = []
  })

  function consumer() {
    const scope = effectScope()
    const result = scope.run(() => useBottomChromeCover())
    scopes.push(scope)
    return { scope, ...result }
  }

  function report(covered) {
    mockBottomChromeCover.mock.calls[0][0](covered)
  }

  test('is_covered starts false, so a bottom-pinned element pads itself before any measurement', () => {
    const { is_covered } = consumer()

    expect(is_covered.value).toBe(false)
  })

  test('is_covered follows what the platform reports', () => {
    const { is_covered } = consumer()

    report(true)
    expect(is_covered.value).toBe(true)

    report(false)
    expect(is_covered.value).toBe(false)
  })

  test('hands consumers a read-only flag', () => {
    const { is_covered } = consumer()

    expect(isReadonly(is_covered)).toBe(true)
  })

  test('subscribes once and shares the result across consumers', () => {
    consumer()
    const b = consumer()

    report(true)

    expect(mockBottomChromeCover).toHaveBeenCalledOnce()
    expect(b.is_covered.value).toBe(true)
  })

  test('unsubscribes only once the last consumer disposes', () => {
    const a = consumer()
    const b = consumer()

    a.scope.stop()
    expect(mockStop).not.toHaveBeenCalled()

    b.scope.stop()
    expect(mockStop).toHaveBeenCalledOnce()
  })

  test('resubscribes when a new consumer arrives after all disposed', () => {
    consumer().scope.stop()

    consumer()

    expect(mockBottomChromeCover).toHaveBeenCalledTimes(2)
  })
})
