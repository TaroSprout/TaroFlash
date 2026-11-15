import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, effectScope, h, nextTick, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import '@/styles/main.css'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'
import { setChromeCovered } from '../../../helpers/chrome-cover-mock'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

const { answer, inset } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null), inset: { value: 0 } }
})

vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer })
}))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/composables/ui/safe-area', async () => {
  const m = await import('../../../helpers/chrome-cover-mock')
  return m.chromeCoverMockModule
})

vi.mock('@/platform/keyboard', async (importOriginal) => {
  const original = await importOriginal()
  return { ...original, keyboardInset: () => inset.value }
})

vi.mock('@/utils/animations/popover', async (importOriginal) => ({
  ...(await importOriginal()),
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

import AnchoredPopover from '@/components/dock/anchored-popover.vue'
import { popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import {
  openDockPopover,
  useDockKeyNames,
  useDockPopover,
  useDockPopoverOpener
} from '@/components/dock/popovers'
import { useOverlayStore } from '@/overlay/stack'

const NAME = 'test-popover'

let wrapper
let pinia
let scope
let key
let key_ref

const Content = defineComponent({
  setup: () => () =>
    h('div', {
      'data-testid': 'popover-content',
      style: { width: '100px', height: '100px' }
    })
})

const box = () => document.querySelector('[data-testid="anchored-popover"]')
const content = () => document.querySelector('[data-testid="popover-content"]')

function placeKey({ left, top, width = 40, height = 40 }) {
  Object.assign(key.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`
  })
}

async function mountPopover(mode = 'bottom-dock', props = {}) {
  answer.value = { layout_mode: mode }
  wrapper = mount(AnchoredPopover, {
    props: { name: NAME, ...props },
    slots: { default: () => h(Content) },
    global: { plugins: [pinia], stubs: { transition: false } },
    attachTo: document.body
  })
  await flushPromises()
}

async function openPopover() {
  openDockPopover(NAME, key)
  await flushPromises()
}

beforeEach(() => {
  pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  mountOverlayLayers()
  setKeyboardOpen(false)
  setChromeCovered(false)
  inset.value = 0
  key = document.createElement('button')
  document.body.appendChild(key)
  key_ref = shallowRef(key)
  scope = effectScope()
  scope.run(() => {
    useDockKeyNames(() => [NAME], key_ref)
    useDockPopover(NAME, shallowRef(null))
  })
  placeKey({ left: 260, top: 400 })
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  scope.stop()
  key.remove()
  removeOverlayLayers()
  vi.clearAllMocks()
})

describe('AnchoredPopover — visibility', () => {
  test('renders nothing while the popover is closed', async () => {
    await mountPopover()

    expect(box()).toBeNull()
  })

  test('renders its slot once the popover opens', async () => {
    await mountPopover()

    await openPopover()

    expect(content()).not.toBeNull()
  })

  test('teleports into the stack overlay layer', async () => {
    await mountPopover()

    await openPopover()

    const stack = document.querySelector('[data-testid="overlay-layer-stack"]')
    expect(stack.contains(box())).toBe(true)
  })

  test('never renders on desktop even while the popover is open', async () => {
    await mountPopover('desktop')

    await openPopover()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(box()).toBeNull()
  })

  test('disappears once the popover closes', async () => {
    await mountPopover()
    await openPopover()

    useOverlayStore().closeAll()
    await flushPromises()

    expect(box()).toBeNull()
  })

  test('plays the pop-in on enter and the pop-out on leave', async () => {
    await mountPopover()

    await openPopover()
    expect(popoverPopIn).toHaveBeenCalledOnce()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(popoverPopOut).toHaveBeenCalledOnce()
  })

  test('exposes the dock side it opens on', async () => {
    await mountPopover('side-dock')

    await openPopover()

    expect(box().dataset.side).toBe('left')
  })

  test('a bottom dock opens above', async () => {
    await mountPopover('bottom-dock')

    await openPopover()

    expect(box().dataset.side).toBe('above')
  })

  test('stacks above its layer by seq', async () => {
    await mountPopover()

    await openPopover()

    const [layer] = useOverlayStore().layers
    expect(box().style.zIndex).toBe(String(layer.seq * 2))
  })

  test('reports whether the bottom chrome is covered', async () => {
    setChromeCovered(true)
    await mountPopover()

    await openPopover()

    expect(box().dataset.covered).toBe('true')
  })
})

describe('AnchoredPopover — bottom dock placement', () => {
  test('right-aligns the box to its key', async () => {
    await mountPopover('bottom-dock')

    await openPopover()

    const key_rect = key.getBoundingClientRect()
    expect(box().getBoundingClientRect().right).toBeCloseTo(key_rect.right, 0)
  })

  test('keeps a screen-edge margin when the key sits near the left edge', async () => {
    placeKey({ left: 0, top: 400 })
    await mountPopover('bottom-dock')

    await openPopover()

    expect(box().getBoundingClientRect().left).toBe(24)
  })

  test('keeps a screen-edge margin when the key sits past the right edge', async () => {
    placeKey({ left: window.innerWidth + 400, top: 400 })
    await mountPopover('bottom-dock')

    await openPopover()

    expect(box().getBoundingClientRect().right).toBeCloseTo(window.innerWidth - 24, 0)
  })

  test('re-places when the key resizes', async () => {
    await mountPopover('bottom-dock')
    await openPopover()

    placeKey({ left: 260, top: 400, width: 100 })

    await vi.waitFor(() => expect(box().getBoundingClientRect().right).toBeCloseTo(360, 0))
  })

  test('re-places when the viewport resizes', async () => {
    await mountPopover('bottom-dock')
    await openPopover()

    placeKey({ left: 200, top: 400 })
    window.dispatchEvent(new Event('resize'))
    await nextTick()

    expect(box().getBoundingClientRect().right).toBeCloseTo(240, 0)
  })

  test('keeps its last placement when the key disappears while open', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    scope.run(() => useDockPopoverOpener(NAME, shallowRef(outside)))
    await mountPopover('bottom-dock')
    await openPopover()
    await vi.waitFor(() => expect(box().style.left).not.toBe(''))

    key_ref.value = null
    content().style.width = '160px'

    await vi.waitFor(() => expect(box().getBoundingClientRect().right).toBeCloseTo(300, 0))
    outside.remove()
  })
})

describe('AnchoredPopover — side dock placement', () => {
  test('bottom-aligns the box to its key', async () => {
    placeKey({ left: 700, top: 360 })
    await mountPopover('side-dock')

    await openPopover()

    expect(box().getBoundingClientRect().bottom).toBeCloseTo(400, 0)
  })

  test('keeps a screen-edge margin when the key sits near the top', async () => {
    placeKey({ left: 700, top: 0, height: 20 })
    await mountPopover('side-dock')

    await openPopover()

    expect(box().getBoundingClientRect().top).toBe(24)
  })

  test('stands 4px past the left edge of the side dock holding its key', async () => {
    const dock = document.createElement('div')
    dock.dataset.testid = 'side-dock'
    Object.assign(dock.style, {
      position: 'fixed',
      left: '600px',
      top: '0px',
      width: '80px',
      height: '300px'
    })
    document.body.appendChild(dock)
    dock.appendChild(key)
    await mountPopover('side-dock')

    await openPopover()

    expect(box().style.right).toBe(`${document.documentElement.clientWidth - 600 + 4}px`)
    dock.remove()
  })

  test('sets no inline right without a side dock around the key', async () => {
    await mountPopover('side-dock')

    await openPopover()
    await vi.waitFor(() => expect(box().style.top).not.toBe(''))

    expect(box().style.right).toBe('')
  })

  test('keeps the side dock edge it measured once the key element goes away', async () => {
    const dock = document.createElement('div')
    dock.dataset.testid = 'side-dock'
    Object.assign(dock.style, {
      position: 'fixed',
      left: '600px',
      top: '0px',
      width: '80px',
      height: '300px'
    })
    document.body.appendChild(dock)
    dock.appendChild(key)
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    scope.run(() => useDockPopoverOpener(NAME, shallowRef(outside)))
    await mountPopover('side-dock')
    await openPopover()
    const expected = `${document.documentElement.clientWidth - 600 + 4}px`
    await vi.waitFor(() => expect(box().style.right).toBe(expected))

    key_ref.value = null
    content().style.width = '160px'
    await vi.waitFor(() => expect(box().getBoundingClientRect().width).toBeGreaterThan(150))

    expect(box().style.right).toBe(expected)
    dock.remove()
    outside.remove()
  })

  test('re-places when the layout flips from bottom to side dock', async () => {
    await mountPopover('bottom-dock')
    await openPopover()

    answer.value = { layout_mode: 'side-dock' }
    await flushPromises()

    expect(box().dataset.side).toBe('left')
    expect(box().style.top).not.toBe('')
  })
})

describe('AnchoredPopover — keyboard', () => {
  test('a bottom-dock box rises above the keyboard', async () => {
    inset.value = 300
    setKeyboardOpen(true)
    await mountPopover('bottom-dock')

    await openPopover()

    expect(box().style.getPropertyValue('--anchored-popover-bottom')).toBe('308px')
  })

  test('re-places when the keyboard opens while the popover is open', async () => {
    await mountPopover('bottom-dock')
    await openPopover()
    expect(box().style.getPropertyValue('--anchored-popover-bottom')).toBe('')

    inset.value = 250
    setKeyboardOpen(true)
    await flushPromises()

    expect(box().style.getPropertyValue('--anchored-popover-bottom')).toBe('258px')
  })

  test('a side-dock box ignores the keyboard', async () => {
    inset.value = 300
    setKeyboardOpen(true)
    await mountPopover('side-dock')

    await openPopover()

    expect(box().style.getPropertyValue('--anchored-popover-bottom')).toBe('')
  })

  test('forgets its placement once it has left', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    scope.run(() => useDockPopoverOpener(NAME, shallowRef(outside)))
    await mountPopover('bottom-dock')
    await openPopover()
    await vi.waitFor(() => expect(box().style.left).not.toBe(''))
    useOverlayStore().closeAll()
    await flushPromises()

    key_ref.value = null
    openDockPopover(NAME, outside)
    await flushPromises()

    expect(box().style.left).toBe('')
    outside.remove()
  })
})

describe('AnchoredPopover — keep_mounted', () => {
  test('keeps the box and its slot in the DOM while closed', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })

    expect(box()).not.toBeNull()
    expect(content()).not.toBeNull()
  })

  test('hides the box once the popover has closed', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })
    await openPopover()
    expect(box().style.display).not.toBe('none')

    useOverlayStore().closeAll()
    await flushPromises()

    expect(box()).not.toBeNull()
    expect(box().style.display).toBe('none')
  })

  test('keeps the slot content mounted across a close and reopen', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })
    await openPopover()
    const before = content()

    useOverlayStore().closeAll()
    await flushPromises()
    await openPopover()

    expect(content()).toBe(before)
  })

  test('plays the pop-in on open and the pop-out on close', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })

    await openPopover()
    expect(popoverPopIn).toHaveBeenCalledOnce()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(popoverPopOut).toHaveBeenCalledOnce()
  })

  test('emits after-leave once the close animation finishes, not before', async () => {
    let finish
    popoverPopOut.mockReturnValueOnce({ done: new Promise((resolve) => (finish = resolve)) })
    await mountPopover('bottom-dock', { keep_mounted: true })
    await openPopover()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(wrapper.emitted('after-leave')).toBeUndefined()

    finish()
    await flushPromises()
    expect(wrapper.emitted('after-leave')).toHaveLength(1)
  })

  test('the default mode still removes the box once closed', async () => {
    await mountPopover('bottom-dock')
    await openPopover()
    expect(box()).not.toBeNull()

    useOverlayStore().closeAll()
    await flushPromises()

    expect(box()).toBeNull()
  })
})
