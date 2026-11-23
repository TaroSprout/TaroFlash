import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, effectScope, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { slotStub } from '@tests/helpers/slot-stub'

const { mockPointerCoarse } = vi.hoisted(() => ({ mockPointerCoarse: { value: false } }))
vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => mockPointerCoarse
}))

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

const { answer, geometry, dock_mode } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null), geometry: shallowRef(null), dock_mode: { on: false } }
})
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer }),
  useDockGeometry: () => ({ geometry, previous: { value: null } })
}))
vi.mock('@/composables/dock-mode', () => ({ isDockModeOn: () => dock_mode.on }))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})
vi.mock('@/composables/ui/safe-area', async () => {
  const m = await import('../../../helpers/chrome-cover-mock')
  return m.chromeCoverMockModule
})

const { escRegistration } = vi.hoisted(() => ({ escRegistration: { current: null } }))
vi.mock('@/stores/shortcuts', () => ({
  useShortcuts: () => ({
    register: (reg) => {
      if (reg.combo === 'esc') escRegistration.current = reg
    }
  })
}))

vi.mock('@/utils/animations/phone', () => ({
  slideDownBlurIn: vi.fn((_el, done) => done?.()),
  slideUpBlurOut: vi.fn((_el, done) => done?.()),
  slideUpBlurIn: vi.fn((_el, done) => done?.()),
  slideDownBlurOut: vi.fn((_el, done) => done?.())
}))

vi.mock('@/utils/animations/popover', () => ({
  popoverFade: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

const { popoverPopIn, popoverPopOut } = await import('@/utils/animations/popover')
const { slideDownBlurIn, slideUpBlurOut, slideUpBlurIn, slideDownBlurOut } =
  await import('@/utils/animations/phone')
const { useDockKeyNames } = await import('@/composables/dock/popovers')
const { useOverlayStore } = await import('@/overlay')
const { useTaroPhoneStore } = await import('@/stores/taro-phone')
const { default: TaroPhoneIndex } = await import('@/components/taro-phone/index.vue')

const AppLauncherStub = defineComponent({
  name: 'AppLauncher',
  setup: () => slotStub('app-launcher-stub')
})

function makeDeferredClose() {
  const { promise, resolve } = Promise.withResolvers()
  return { promise, resolve }
}

let wrapper
let key_scope
let key_element

function nameTaroPhone() {
  key_element = document.createElement('button')
  document.body.appendChild(key_element)
  key_scope = effectScope()
  key_scope.run(() => useDockKeyNames(() => ['taro-phone'], shallowRef(key_element)))
}

async function mountPhone(mode = 'desktop') {
  answer.value = { layout_mode: mode }
  wrapper = mount(TaroPhoneIndex, {
    attachTo: document.body,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
      stubs: { AppLauncher: AppLauncherStub, transition: false }
    }
  })
  await flushPromises()
  return wrapper
}

const smallPhone = () => document.querySelector('[data-testid="phone__home-button"]')
const basePhone = () => document.querySelector('[data-testid="phone__body"]')
const closeButton = () => document.querySelector('[data-testid="phone__close"]')

async function openFromSmallPhone() {
  smallPhone().closest('[data-testid="phone"]').click()
  await vi.waitFor(() => expect(basePhone()).not.toBeNull())
}

beforeEach(() => {
  mockPointerCoarse.value = false
  dock_mode.on = false
  escRegistration.current = null
  setKeyboardOpen(false)
  mountOverlayLayers()
  nameTaroPhone()
  mockEmitSfx.mockClear()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  key_scope.stop()
  key_element.remove()
  removeOverlayLayers()
})

describe('TaroPhoneIndex — desktop', () => {
  test('renders the phone stage with the small phone and no open phone', async () => {
    await mountPhone('desktop')

    expect(document.querySelector('[data-testid="phone-stage"]')).not.toBeNull()
    expect(smallPhone()).not.toBeNull()
    expect(basePhone()).toBeNull()
  })

  test('places the small phone itself, absolutely at the stage top right', async () => {
    await mountPhone('desktop')

    const style = getComputedStyle(smallPhone().closest('[data-testid="phone"]'))

    expect(style.position).toBe('absolute')
    expect(style.top).toBe('0px')
    expect(style.right).toBe('0px')
  })

  test('clicking the small phone opens the base phone', async () => {
    await mountPhone('desktop')

    await openFromSmallPhone()

    expect(basePhone()).not.toBeNull()
  })

  test('opening plays phone.open, never dialog.open', async () => {
    await mountPhone('desktop')

    await openFromSmallPhone()

    expect(mockEmitSfx).toHaveBeenCalledWith('phone.open')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.open')
  })

  test('the base phone close button closes it and plays phone.close', async () => {
    await mountPhone('desktop')
    await openFromSmallPhone()
    mockEmitSfx.mockClear()

    closeButton().click()
    await flushPromises()

    expect(basePhone()).toBeNull()
    expect(mockEmitSfx).toHaveBeenCalledWith('phone.close')
  })

  test('hides the small phone while the base phone is open', async () => {
    await mountPhone('desktop')

    await openFromSmallPhone()

    expect(smallPhone().closest('[data-testid="phone"]').style.display).toBe('none')
  })
})

describe('TaroPhoneIndex — small phone on desktop only', () => {
  test.each(['bottom-dock', 'side-dock'])('%s renders no small phone or stage', async (mode) => {
    await mountPhone(mode)

    expect(smallPhone()).toBeNull()
    expect(document.querySelector('[data-testid="phone-stage"]')).toBeNull()
  })

  test.each(['bottom-dock', 'side-dock'])(
    '%s shows the base phone in an anchored popover once opened',
    async (mode) => {
      await mountPhone(mode)
      const store = useTaroPhoneStore()

      store.open()
      await flushPromises()

      expect(document.querySelector('[data-testid="anchored-popover"]')).not.toBeNull()
      expect(basePhone()).not.toBeNull()
    }
  )

  test('side-dock opens and closes the base phone with the phone slide, not the pop', async () => {
    await mountPhone('side-dock')
    vi.clearAllMocks()

    useTaroPhoneStore().open()
    await flushPromises()
    expect(slideUpBlurIn).toHaveBeenCalled()
    expect(popoverPopIn).not.toHaveBeenCalled()

    useTaroPhoneStore().close()
    await flushPromises()
    expect(slideDownBlurOut).toHaveBeenCalled()
    expect(popoverPopOut).not.toHaveBeenCalled()
  })

  test('bottom-dock keeps the pop and plays no phone slide', async () => {
    await mountPhone('bottom-dock')
    vi.clearAllMocks()

    useTaroPhoneStore().open()
    await flushPromises()
    expect(popoverPopIn).toHaveBeenCalled()
    expect(slideUpBlurIn).not.toHaveBeenCalled()

    useTaroPhoneStore().close()
    await flushPromises()
    expect(popoverPopOut).toHaveBeenCalled()
    expect(slideDownBlurOut).not.toHaveBeenCalled()
  })

  test.each([
    ['side-dock', 'over'],
    ['bottom-dock', 'above']
  ])('%s docks the phone with placement side %s', async (mode, side) => {
    await mountPhone(mode)

    useTaroPhoneStore().open()
    await flushPromises()

    expect(useOverlayStore().layers.at(-1).placement.side()).toBe(side)
  })

  test('the anchored popover is absent while the phone is closed', async () => {
    await mountPhone('bottom-dock')

    expect(document.querySelector('[data-testid="anchored-popover"]')).toBeNull()
  })

  test('the stage appears when the layout becomes desktop', async () => {
    await mountPhone('bottom-dock')

    answer.value = { layout_mode: 'desktop' }
    await flushPromises()

    expect(smallPhone()).not.toBeNull()
  })
})

describe('TaroPhoneIndex — esc', () => {
  test('opens the phone when it is closed, no dock mode is on, and a dock key names it', async () => {
    await mountPhone('desktop')

    expect(escRegistration.current.when()).toBe(true)
    escRegistration.current.handler()
    await flushPromises()

    expect(basePhone()).not.toBeNull()
  })

  test('does not claim esc while the phone is open', async () => {
    await mountPhone('desktop')
    await openFromSmallPhone()

    expect(escRegistration.current.when()).toBe(false)
  })

  test('does not claim esc while a dock mode is on', async () => {
    await mountPhone('desktop')
    dock_mode.on = true

    expect(escRegistration.current.when()).toBe(false)
  })

  test('does not claim esc when no dock key names the phone', async () => {
    key_scope.stop()
    await mountPhone('bottom-dock')

    expect(escRegistration.current.when()).toBe(false)
  })

  test('does not claim esc when the naming key is inert', async () => {
    await mountPhone('bottom-dock')
    key_element.setAttribute('inert', '')

    expect(escRegistration.current.when()).toBe(false)
  })

  test('does not claim esc when the naming key sits in an inert subtree', async () => {
    const host = document.createElement('div')
    host.setAttribute('inert', '')
    document.body.appendChild(host)
    host.appendChild(key_element)
    await mountPhone('bottom-dock')

    expect(escRegistration.current.when()).toBe(false)
    host.remove()
  })

  test('does not claim esc when the naming key is no longer connected', async () => {
    await mountPhone('bottom-dock')
    key_element.remove()

    expect(escRegistration.current.when()).toBe(false)
  })

  test('claims esc again once the phone closes', async () => {
    await mountPhone('desktop')
    await openFromSmallPhone()

    closeButton().click()
    await flushPromises()

    expect(escRegistration.current.when()).toBe(true)
  })
})

describe('TaroPhoneIndex — openApp hide/reopen', () => {
  test('desktop: hides the base phone and reopens it once the app resolves', async () => {
    await mountPhone('desktop')
    await openFromSmallPhone()
    const store = useTaroPhoneStore()
    const deferred = makeDeferredClose()

    store.openApp(deferred.promise)
    await flushPromises()
    expect(basePhone()).toBeNull()

    deferred.resolve(undefined)
    await flushPromises()
    expect(basePhone()).not.toBeNull()
  })

  test('off desktop: the phone stays closed once the app resolves', async () => {
    await mountPhone('bottom-dock')
    const store = useTaroPhoneStore()
    store.open()
    await flushPromises()
    const deferred = makeDeferredClose()

    store.openApp(deferred.promise)
    deferred.resolve(undefined)
    await flushPromises()

    expect(basePhone()).toBeNull()
  })
})

describe('TaroPhoneIndex — unmount', () => {
  test('unbinds the store so it no longer opens anything', async () => {
    await mountPhone('desktop')
    const store = useTaroPhoneStore()

    wrapper.unmount()
    wrapper = undefined
    store.open()

    expect(store.is_open).toBe(false)
  })
})

describe('TaroPhoneIndex — coarse-pointer direction split', () => {
  const clearAnimations = () => vi.clearAllMocks()

  test('fine pointer opens with slideUpBlurIn and closes with slideDownBlurOut', async () => {
    mockPointerCoarse.value = false
    await mountPhone('desktop')
    clearAnimations()

    await openFromSmallPhone()
    expect(slideUpBlurIn).toHaveBeenCalled()
    expect(slideDownBlurIn).not.toHaveBeenCalled()
    clearAnimations()

    closeButton().click()
    await flushPromises()
    expect(slideDownBlurOut).toHaveBeenCalled()
    expect(slideUpBlurOut).not.toHaveBeenCalled()
  })

  test('coarse pointer opens with slideDownBlurIn and closes with slideUpBlurOut', async () => {
    mockPointerCoarse.value = true
    await mountPhone('desktop')
    clearAnimations()

    await openFromSmallPhone()
    expect(slideDownBlurIn).toHaveBeenCalled()
    expect(slideUpBlurIn).not.toHaveBeenCalled()
    clearAnimations()

    useTaroPhoneStore().close()
    await flushPromises()
    expect(slideUpBlurOut).toHaveBeenCalled()
    expect(slideDownBlurOut).not.toHaveBeenCalled()
  })
})
