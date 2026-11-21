import { describe, test, expect, vi } from 'vite-plus/test'
import { createEventHook } from '@/utils/event-hook'

describe('createEventHook', () => {
  test('runs handlers in registration order', () => {
    const hook = createEventHook()
    const order = []
    hook.on(() => order.push('first'))
    hook.on(() => order.push('second'))
    hook.on(() => order.push('third'))

    hook.emit()

    expect(order).toEqual(['first', 'second', 'third'])
  })

  test('runs handlers synchronously', () => {
    const hook = createEventHook()
    const handler = vi.fn()
    hook.on(handler)

    hook.emit()

    expect(handler).toHaveBeenCalledOnce()
  })

  test('stops running a handler once it unsubscribes, leaving the others', () => {
    const hook = createEventHook()
    const removed = vi.fn()
    const kept = vi.fn()
    const unsubscribe = hook.on(removed)
    hook.on(kept)

    unsubscribe()
    hook.emit()

    expect(removed).not.toHaveBeenCalled()
    expect(kept).toHaveBeenCalledOnce()
  })

  test('unsubscribing twice is harmless', () => {
    const hook = createEventHook()
    const kept = vi.fn()
    const unsubscribe = hook.on(vi.fn())
    hook.on(kept)

    unsubscribe()
    unsubscribe()
    hook.emit()

    expect(kept).toHaveBeenCalledOnce()
  })

  test('registering the same handler twice runs it once', () => {
    const hook = createEventHook()
    const handler = vi.fn()
    hook.on(handler)
    hook.on(handler)

    hook.emit()

    expect(handler).toHaveBeenCalledOnce()
  })

  test('a handler can unsubscribe itself during emit without skipping others', () => {
    const hook = createEventHook()
    const second = vi.fn()
    const self = vi.fn(() => unsubscribe())
    const unsubscribe = hook.on(self)
    hook.on(second)

    hook.emit()
    hook.emit()

    expect(self).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledTimes(2)
  })

  test('hooks are independent of each other', () => {
    const a = createEventHook()
    const b = createEventHook()
    const onA = vi.fn()
    const onB = vi.fn()
    a.on(onA)
    b.on(onB)

    a.emit()

    expect(onA).toHaveBeenCalledOnce()
    expect(onB).not.toHaveBeenCalled()
  })

  test('emitting with no handlers does nothing', () => {
    expect(() => createEventHook().emit()).not.toThrow()
  })
})
