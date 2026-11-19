import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { mountComposable } from '@tests/helpers/mount-composable'
import { setActivePinia, createPinia } from 'pinia'
import { useLayerFocus } from '@/overlay/behaviors/focus'
import { setContentFocusTarget } from '@/layout-context/content-focus'
import { useOverlayStore } from '@/overlay/stack'
import { makeLayerInit, registerLayer, registerModal } from '@tests/fixtures/overlay'

let app

function button(label, parent = document.body) {
  const el = document.createElement('button')
  el.textContent = label
  el.dataset.testid = `layer-focus-${label}`
  parent.appendChild(el)
  return el
}

function surfaceWith(...labels) {
  const surface = document.createElement('div')
  document.body.appendChild(surface)
  return { surface, buttons: labels.map((label) => button(label, surface)) }
}

async function settle() {
  await flushPromises()
}

function pressTab(shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true
  })
  document.dispatchEvent(event)
  return event
}

beforeEach(() => {
  setActivePinia(createPinia())
  document.body.innerHTML = ''
})

afterEach(() => {
  setContentFocusTarget(null)
  app?.unmount()
  app = undefined
})

describe('useLayerFocus', () => {
  test('focus moves to the first focusable element of a layer that opens', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)

    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    expect(document.activeElement).toBe(buttons[0])
  })

  test('focus stays put when it is already inside the opening layer', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    buttons[1].focus()
    app = mountComposable(useLayerFocus)

    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    expect(document.activeElement).toBe(buttons[1])
  })

  test('a surface with nothing focusable takes focus itself', async () => {
    const surface = document.createElement('div')
    surface.textContent = 'plain'
    document.body.appendChild(surface)
    app = mountComposable(useLayerFocus)

    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    expect(document.activeElement).toBe(surface)
  })

  test('a modal entry also takes focus when it opens', async () => {
    const { surface, buttons } = surfaceWith('first')
    app = mountComposable(useLayerFocus)

    registerModal(useOverlayStore(), { id: 'modal', surface: () => surface })
    await settle()

    expect(document.activeElement).toBe(buttons[0])
  })

  test('Tab on the last focusable element wraps to the first', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    buttons[1].focus()

    const event = pressTab()

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
  })

  test('Shift+Tab on the first focusable element wraps to the last', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    const event = pressTab(true)

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[1])
  })

  test('Tab in the middle of the surface is left to the browser', async () => {
    const { surface, buttons } = surfaceWith('first', 'second', 'third')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    buttons[1].focus()

    const event = pressTab()

    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[1])
  })

  test('Tab with focus outside the surface pulls it back in', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    const stray = button('stray')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    stray.focus()

    const event = pressTab()

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
  })

  test('Tab on a surface with nothing focusable is swallowed', async () => {
    const surface = document.createElement('div')
    document.body.appendChild(surface)
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    expect(pressTab().defaultPrevented).toBe(true)
  })

  test('a non-Tab key is ignored', async () => {
    const { surface } = surfaceWith('first')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()

    const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    document.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  test('Tab does nothing while no layer is open', () => {
    app = mountComposable(useLayerFocus)

    expect(pressTab().defaultPrevented).toBe(false)
  })

  test('closing the layer returns focus to its opener', async () => {
    const opener = button('opener')
    const { surface, buttons } = surfaceWith('inside')
    opener.focus()
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => surface, opener: () => opener }))
    await settle()
    expect(document.activeElement).toBe(buttons[0])

    store.remove('pop')
    await settle()

    expect(document.activeElement).toBe(opener)
  })

  test('closing returns focus to the host surface when the opener is gone', async () => {
    const host = surfaceWith('host-item', 'host-opener')
    const { surface } = surfaceWith('inside')
    let opener = host.buttons[1]
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('host', { surface: () => host.surface }))
    registerLayer(store, makeLayerInit('child', { surface: () => surface, opener: () => opener }))
    await settle()
    opener = undefined

    store.remove('child')
    await settle()

    expect(document.activeElement).toBe(host.buttons[0])
  })

  test('closing falls back to the content focus target when there is no opener and no host', async () => {
    const main = document.createElement('main')
    main.tabIndex = -1
    document.body.appendChild(main)
    setContentFocusTarget(() => main.focus())
    const { surface } = surfaceWith('inside')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => surface }))
    await settle()

    store.remove('pop')
    await settle()

    expect(document.activeElement).toBe(main)
  })

  test('closing leaves focus alone when it already sits outside the closed layer', async () => {
    const opener = button('opener')
    const other = button('other')
    const { surface } = surfaceWith('inside')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => surface, opener: () => opener }))
    await settle()
    other.focus()

    store.remove('pop')
    await settle()

    expect(document.activeElement).toBe(other)
  })

  test('Tab is left alone while the top layer panel is hidden and the layer stays registered', async () => {
    const { surface } = surfaceWith('first', 'second')
    const stray = button('stray')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => surface }))
    await settle()
    stray.focus()
    surface.style.display = 'none'

    const event = pressTab()

    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(stray)
    expect(store.layers).toHaveLength(1)
  })

  test('Tab is trapped again once the hidden panel shows', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    const stray = button('stray')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    stray.focus()
    surface.style.display = 'none'
    expect(pressTab().defaultPrevented).toBe(false)

    surface.style.display = ''
    const event = pressTab()

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
  })

  test('a layer whose surface mounts after it is added takes focus once it appears', async () => {
    const { surface, buttons } = surfaceWith('first')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()

    registerLayer(store, makeLayerInit('pop'))
    await settle()
    expect(document.activeElement).not.toBe(buttons[0])

    store.setSurface('pop', surface)
    await settle()

    expect(document.activeElement).toBe(buttons[0])
  })

  test('removing a layer before its surface appears leaves a late surface unfocused', async () => {
    const opener = button('opener')
    const { surface, buttons } = surfaceWith('first')
    opener.focus()
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { opener: () => opener }))
    await settle()

    store.remove('pop')
    await settle()
    store.setSurface('pop', surface)
    await settle()

    expect(document.activeElement).toBe(opener)
    expect(document.activeElement).not.toBe(buttons[0])
  })

  test('removing the focused child of a surface moves focus to its first focusable', async () => {
    const { surface, buttons } = surfaceWith('first', 'second', 'third')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    expect(document.activeElement).toBe(buttons[0])

    buttons[0].remove()
    await settle()

    expect(document.activeElement).toBe(buttons[1])
  })

  test('a child mutation leaves focus alone when it was moved deliberately outside the surface', async () => {
    const stray = button('stray')
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    stray.focus()

    buttons[0].remove()
    await settle()

    expect(document.activeElement).toBe(stray)
  })

  test('focusable content that mounts late takes focus from a surface that fell back to itself', async () => {
    const surface = document.createElement('div')
    document.body.appendChild(surface)
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    expect(document.activeElement).toBe(surface)

    const late = button('late', surface)
    await settle()

    expect(document.activeElement).toBe(late)
  })

  test('late content leaves focus alone when it was moved deliberately outside the surface', async () => {
    const stray = button('stray')
    const surface = document.createElement('div')
    document.body.appendChild(surface)
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    expect(document.activeElement).toBe(surface)
    stray.focus()

    button('late', surface)
    await settle()

    expect(document.activeElement).toBe(stray)
  })

  test('late content leaves focus alone on a surface that is focusable in its own right', async () => {
    const surface = document.createElement('div')
    surface.tabIndex = 0
    document.body.appendChild(surface)
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    expect(document.activeElement).toBe(surface)

    button('late', surface)
    await settle()

    expect(document.activeElement).toBe(surface)
  })

  test('a swapped surface stops being observed and the new one is observed', async () => {
    const old = surfaceWith('old-first', 'old-second')
    const next = surfaceWith('new-first', 'new-second')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => old.surface }))
    await settle()

    store.setSurface('pop', next.surface)
    await settle()
    old.buttons[0].remove()
    await settle()
    expect(document.activeElement).toBe(document.body)

    next.buttons[0].focus()
    next.buttons[0].remove()
    await settle()
    expect(document.activeElement).toBe(next.buttons[1])
  })

  test('a surface going undefined stops being observed', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)
    const store = useOverlayStore()
    registerLayer(store, makeLayerInit('pop', { surface: () => surface }))
    await settle()

    store.setSurface('pop', undefined)
    await settle()
    buttons[0].remove()
    await settle()

    expect(document.activeElement).toBe(document.body)
  })

  test('unmounting removes the Tab trap', async () => {
    const { surface, buttons } = surfaceWith('first', 'second')
    app = mountComposable(useLayerFocus)
    registerLayer(useOverlayStore(), makeLayerInit('pop', { surface: () => surface }))
    await settle()
    buttons[1].focus()

    app.unmount()
    app = undefined

    expect(pressTab().defaultPrevented).toBe(false)
  })
})
