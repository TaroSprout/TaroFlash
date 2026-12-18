import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createEventHook, createIsolatedHook } from '@/utils/event-hook'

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

  test('emit settles only once every handler has settled', async () => {
    const hook = createEventHook()
    let release
    const slow = new Promise((resolve) => {
      release = resolve
    })
    const done = vi.fn()
    hook.on(() => slow)
    hook.on(() => undefined)

    hook.emit().then(done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    release()
    await flushPromises()
    expect(done).toHaveBeenCalledOnce()
  })

  test('emit still settles when a handler returns a rejected promise', async () => {
    const hook = createEventHook()
    hook.on(() => Promise.reject(new Error('nope')))

    await expect(hook.emit()).resolves.toBeUndefined()
  })

  test('emit settles at once when handlers return nothing', async () => {
    const hook = createEventHook()
    hook.on(vi.fn())

    await expect(hook.emit()).resolves.toBeUndefined()
  })

  test('a handler that throws synchronously still throws out of emit', () => {
    const hook = createEventHook()
    hook.on(() => {
      throw new Error('sync')
    })

    expect(() => hook.emit()).toThrow('sync')
  })

  test('passes the payload to every handler', () => {
    const hook = createEventHook()
    const first = vi.fn()
    const second = vi.fn()
    hook.on(first)
    hook.on(second)

    hook.emit({ id: 1 })

    expect(first).toHaveBeenCalledWith({ id: 1 })
    expect(second).toHaveBeenCalledWith({ id: 1 })
  })
})

describe('createIsolatedHook', () => {
  test('passes the payload to every handler', async () => {
    const hook = createIsolatedHook()
    const first = vi.fn()
    const second = vi.fn()
    hook.on(first)
    hook.on(second)

    await hook.emit('payload')

    expect(first).toHaveBeenCalledWith('payload')
    expect(second).toHaveBeenCalledWith('payload')
  })

  test('a handler that throws neither throws out of emit nor stops later handlers', async () => {
    const hook = createIsolatedHook()
    const later = vi.fn()
    hook.on(() => {
      throw new Error('handler failed')
    })
    hook.on(later)

    await expect(hook.emit()).resolves.toBeUndefined()
    expect(later).toHaveBeenCalledOnce()
  })

  test('an unsubscribed handler hears nothing', async () => {
    const hook = createIsolatedHook()
    const handler = vi.fn()
    const off = hook.on(handler)

    off()
    await hook.emit()

    expect(handler).not.toHaveBeenCalled()
  })
})
