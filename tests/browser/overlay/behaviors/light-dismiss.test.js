import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountComposable } from '@tests/helpers/mount-composable'
import { setActivePinia, createPinia } from 'pinia'
import { useLightDismiss } from '@/overlay/behaviors/light-dismiss'
import { useOverlayStore } from '@/overlay/stack'
import { mountElement } from '@tests/fixtures/dom'
import { makeLayerInit, makeModalInit, registerLayer } from '@tests/fixtures/overlay'

let app

function fire(target, type) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true }))
}

function firePointer(target, type) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true }))
}

function tap(target) {
  firePointer(target, 'pointerdown')
  fire(target, 'mousedown')
  firePointer(target, 'pointerup')
  fire(target, 'mouseup')
  fire(target, 'click')
}

function spyOn(target) {
  const seen = {}
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    seen[type] = vi.fn()
    target.addEventListener(type, seen[type])
  }
  return seen
}

async function open(layer) {
  registerLayer(useOverlayStore(), layer)
  await nextTick()
}

beforeEach(() => {
  setActivePinia(createPinia())
  document.body.innerHTML = ''
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useLightDismiss', () => {
  test('a tap outside closes the light layer for reason outside', async () => {
    const onClose = vi.fn()
    const outside = mountElement()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement(), onClose }))

    tap(outside)
    await flushPromises()

    expect(onClose).toHaveBeenCalledWith('outside')
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('the tap that closes it never reaches the element underneath', async () => {
    const outside = mountElement('button')
    const seen = spyOn(outside)
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    tap(outside)

    for (const type of Object.keys(seen)) expect(seen[type]).not.toHaveBeenCalled()
  })

  test('a tap inside the layer surface leaves it open and lets the press through', async () => {
    const surface = mountElement()
    const inner = mountElement('button')
    surface.appendChild(inner)
    const seen = spyOn(inner)
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => surface }))

    tap(inner)
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(seen.click).toHaveBeenCalledTimes(1)
    expect(seen.pointerdown).toHaveBeenCalledTimes(1)
  })

  test('a tap on the opener leaves the layer open and lets the press through', async () => {
    const opener = mountElement('button')
    const seen = spyOn(opener)
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement(), opener: () => opener }))

    tap(opener)
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(seen.click).toHaveBeenCalledTimes(1)
  })

  test('a tap on an element the layer passes through leaves it open and lets the press through', async () => {
    const word = mountElement('span')
    const seen = spyOn(word)
    app = mountComposable(useLightDismiss)
    await open(
      makeLayerInit('pop', {
        surface: () => mountElement(),
        passes_through: (target) => word.contains(target)
      })
    )

    tap(word)
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(seen.click).toHaveBeenCalledTimes(1)
  })

  test('a swallowed outside mousedown is default-prevented', async () => {
    const outside = mountElement('button')
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    firePointer(outside, 'pointerdown')
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true })
    outside.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  test('an opener mousedown is not default-prevented', async () => {
    const opener = mountElement('button')
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement(), opener: () => opener }))

    firePointer(opener, 'pointerdown')
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true })
    opener.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  test('a passes-through mousedown is not default-prevented', async () => {
    const word = mountElement('span')
    app = mountComposable(useLightDismiss)
    await open(
      makeLayerInit('pop', {
        surface: () => mountElement(),
        passes_through: (target) => word.contains(target)
      })
    )

    firePointer(word, 'pointerdown')
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true })
    word.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  test('a cancelled press leaves its pointerdown unprevented', async () => {
    const outside = mountElement()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    const event = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true
    })
    outside.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  test('a cancelled press (a swipe) leaves the layer open', async () => {
    const outside = mountElement()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    firePointer(outside, 'pointerdown')
    firePointer(outside, 'pointercancel')
    fire(outside, 'click')
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('a click with no preceding press outside does not close the layer', async () => {
    const outside = mountElement()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    fire(outside, 'click')
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('a tap outside every layer closes them all', async () => {
    const lower_surface = mountElement()
    const inside_lower = mountElement('button')
    lower_surface.appendChild(inside_lower)
    const onCloseUpper = vi.fn()
    const onCloseLower = vi.fn()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('lower', { surface: () => lower_surface, onClose: onCloseLower }))
    await open(
      makeLayerInit('upper', {
        surface: () => mountElement(),
        opener: () => inside_lower,
        onClose: onCloseUpper
      })
    )

    tap(inside_lower)
    await flushPromises()

    expect(onCloseUpper).not.toHaveBeenCalled()
    expect(onCloseLower).not.toHaveBeenCalled()

    const outside = mountElement()
    tap(outside)
    await flushPromises()

    expect(onCloseUpper).toHaveBeenCalledWith('outside')
    expect(onCloseLower).toHaveBeenCalledWith('outside')
  })

  test('a tap inside a lower layer closes only the layers above it', async () => {
    const lower_surface = mountElement()
    const opener = mountElement('button')
    const sibling = mountElement('button')
    lower_surface.append(opener, sibling)
    const onCloseUpper = vi.fn()
    const onCloseLower = vi.fn()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('lower', { surface: () => lower_surface, onClose: onCloseLower }))
    await open(
      makeLayerInit('upper', {
        surface: () => mountElement(),
        opener: () => opener,
        onClose: onCloseUpper
      })
    )

    tap(sibling)
    await flushPromises()

    expect(onCloseUpper).toHaveBeenCalledWith('outside')
    expect(onCloseLower).not.toHaveBeenCalled()
  })

  test('a layer that does not list outside stays open after the tap', async () => {
    const outside = mountElement()
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement(), closes_on: new Set(['esc']) }))

    tap(outside)
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('a tap is not swallowed when only a modal is open', async () => {
    const outside = mountElement('button')
    const seen = spyOn(outside)
    app = mountComposable(useLightDismiss)
    await open(makeModalInit('modal'))

    tap(outside)

    expect(seen.click).toHaveBeenCalledTimes(1)
    expect(seen.pointerdown).toHaveBeenCalledTimes(1)
  })

  test('a tap stops being swallowed once the last light layer closes', async () => {
    const outside = mountElement('button')
    const seen = spyOn(outside)
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    useOverlayStore().remove('pop')
    await flushPromises()
    tap(outside)

    expect(seen.click).toHaveBeenCalledTimes(1)
  })

  test('unmounting stops the listeners', async () => {
    const outside = mountElement('button')
    const seen = spyOn(outside)
    app = mountComposable(useLightDismiss)
    await open(makeLayerInit('pop', { surface: () => mountElement() }))

    app.unmount()
    app = undefined
    tap(outside)

    expect(seen.click).toHaveBeenCalledTimes(1)
  })

  describe('scroll opt-in', () => {
    const scrolling = new Set(['outside', 'scroll'])

    function scroll(target) {
      const event = new Event('scroll', { bubbles: false, cancelable: true })
      target.dispatchEvent(event)
      return event
    }

    test('a page scroll closes an opted-in layer for reason scroll', async () => {
      const onClose = vi.fn()
      app = mountComposable(useLightDismiss)
      await open(
        makeLayerInit('pop', { surface: () => mountElement(), closes_on: scrolling, onClose })
      )

      scroll(document)
      await flushPromises()

      expect(onClose).toHaveBeenCalledWith('scroll')
      expect(useOverlayStore().layers).toHaveLength(0)
    })

    test('the scroll of an outside element closes an opted-in layer', async () => {
      const onClose = vi.fn()
      const outside = mountElement()
      app = mountComposable(useLightDismiss)
      await open(
        makeLayerInit('pop', { surface: () => mountElement(), closes_on: scrolling, onClose })
      )

      scroll(outside)
      await flushPromises()

      expect(onClose).toHaveBeenCalledWith('scroll')
    })

    test('a scroll inside its own surface leaves the layer open', async () => {
      const surface = mountElement()
      const inner = mountElement()
      surface.appendChild(inner)
      const onClose = vi.fn()
      app = mountComposable(useLightDismiss)
      await open(makeLayerInit('pop', { surface: () => surface, closes_on: scrolling, onClose }))

      scroll(inner)
      await flushPromises()

      expect(onClose).not.toHaveBeenCalled()
      expect(useOverlayStore().layers).toHaveLength(1)
    })

    test('a layer that does not list scroll stays open', async () => {
      const onClose = vi.fn()
      app = mountComposable(useLightDismiss)
      await open(makeLayerInit('pop', { surface: () => mountElement(), onClose }))

      scroll(document)
      await flushPromises()

      expect(onClose).not.toHaveBeenCalled()
      expect(useOverlayStore().layers).toHaveLength(1)
    })

    test('the scroll listener is removed once no light layer is left', async () => {
      const add = vi.spyOn(window, 'addEventListener')
      const remove = vi.spyOn(window, 'removeEventListener')
      app = mountComposable(useLightDismiss)
      await open(makeLayerInit('pop', { surface: () => mountElement(), closes_on: scrolling }))

      useOverlayStore().remove('pop')
      await flushPromises()

      const scroll_handler = add.mock.calls.find(([type]) => type === 'scroll')[1]
      expect(remove).toHaveBeenCalledWith('scroll', scroll_handler, true)
      add.mockRestore()
      remove.mockRestore()
    })
  })
})
