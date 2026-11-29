import { describe, test, expect, vi } from 'vite-plus/test'
import { effectScope, nextTick, shallowRef } from 'vue'
import { useElementBinding, useEventListener } from '@/composables/ui/element-binding'

function inScope(setup) {
  const scope = effectScope()
  scope.run(setup)
  return scope
}

describe('useElementBinding', () => {
  test('binds the element already held at setup', () => {
    const el = document.createElement('div')
    const bind = vi.fn()

    inScope(() => useElementBinding(shallowRef(el), bind))

    expect(bind).toHaveBeenCalledWith(el)
  })

  test('skips a null target', () => {
    const bind = vi.fn()

    inScope(() => useElementBinding(shallowRef(null), bind))

    expect(bind).not.toHaveBeenCalled()
  })

  test('cleans up the old element before binding the new one', async () => {
    const first = document.createElement('div')
    const second = document.createElement('div')
    const target = shallowRef(first)
    const calls = []

    inScope(() =>
      useElementBinding(target, (el) => {
        calls.push(['bind', el])
        return () => calls.push(['cleanup', el])
      })
    )
    target.value = second
    await nextTick()

    expect(calls).toEqual([
      ['bind', first],
      ['cleanup', first],
      ['bind', second]
    ])
  })

  test('cleans up when the scope is disposed', () => {
    const cleanup = vi.fn()
    const scope = inScope(() => useElementBinding(shallowRef(document.body), () => cleanup))

    scope.stop()

    expect(cleanup).toHaveBeenCalledOnce()
  })
})

describe('useEventListener', () => {
  test('listens on the current target and stops after it goes null', async () => {
    const el = document.createElement('div')
    const target = shallowRef(el)
    const handler = vi.fn()

    inScope(() => useEventListener(target, 'click', handler))
    el.dispatchEvent(new Event('click'))
    target.value = null
    await nextTick()
    el.dispatchEvent(new Event('click'))

    expect(handler).toHaveBeenCalledOnce()
  })

  test('accepts a getter target', () => {
    const el = document.createElement('div')
    const handler = vi.fn()

    inScope(() => useEventListener(() => el, 'pointerdown', handler))
    el.dispatchEvent(new Event('pointerdown'))

    expect(handler).toHaveBeenCalledOnce()
  })

  test('removes the listener when the scope is disposed', () => {
    const el = document.createElement('div')
    const handler = vi.fn()
    const scope = inScope(() => useEventListener(shallowRef(el), 'click', handler))

    scope.stop()
    el.dispatchEvent(new Event('click'))

    expect(handler).not.toHaveBeenCalled()
  })
})
