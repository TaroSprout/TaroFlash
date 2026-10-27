import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope } from 'vue'

const { mockOnKeyboard, mockStop } = vi.hoisted(() => ({
  mockOnKeyboard: vi.fn(),
  mockStop: vi.fn()
}))

vi.mock('@/platform/keyboard', () => ({ onKeyboard: mockOnKeyboard }))

describe('useKeyboardOpen', () => {
  let useKeyboardOpen
  let scopes = []

  beforeEach(async () => {
    vi.resetModules()
    mockStop.mockReset()
    mockOnKeyboard.mockReset().mockReturnValue(mockStop)
    ;({ useKeyboardOpen } = await import('@/composables/ui/keyboard'))
  })

  afterEach(() => {
    scopes.forEach((scope) => scope.stop())
    scopes = []
  })

  function consumer() {
    const scope = effectScope()
    const result = scope.run(() => useKeyboardOpen())
    scopes.push(scope)
    return { scope, ...result }
  }

  function report(open) {
    mockOnKeyboard.mock.calls[0][0](open)
  }

  test('is_open starts false before the platform reports anything', () => {
    const { is_open } = consumer()

    expect(is_open.value).toBe(false)
  })

  test('is_open follows what the platform reports', () => {
    const { is_open } = consumer()

    report(true)
    expect(is_open.value).toBe(true)

    report(false)
    expect(is_open.value).toBe(false)
  })

  test('subscribes once and shares the same flag across consumers', () => {
    const a = consumer()
    const b = consumer()

    report(true)

    expect(mockOnKeyboard).toHaveBeenCalledOnce()
    expect(a.is_open).toBe(b.is_open)
    expect(b.is_open.value).toBe(true)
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

    expect(mockOnKeyboard).toHaveBeenCalledTimes(2)
  })
})
