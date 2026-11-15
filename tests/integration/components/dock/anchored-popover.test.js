import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, effectScope, h, nextTick, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import '@/styles/main.css'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

const { answer, geometry, inset } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null), geometry: shallowRef(null), inset: { value: 0 } }
})

vi.mock('@/layout-context/context', () => ({
  useLayoutContext: () => ({ answer }),
  useDockGeometry: () => ({ geometry, previous: { value: null } })
}))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/platform/keyboard', async (importOriginal) => {
  const original = await importOriginal()
  return { ...original, keyboardInset: () => inset.value }
})

vi.mock('@/utils/animations/popover', () => ({
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

import { overridable } from '@tests/helpers/overridable'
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
  inset.value = 0
  geometry.value = null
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

  const standRight = (key_left) =>
    `calc(${document.documentElement.clientWidth - key_left}px + var(--side-dock-pad) + var(--dock-popover-gap-beside))`

  test('stands its right edge past the left edge of its key by the dock pad and beside gap', async () => {
    await mountPopover('side-dock')

    await openPopover()

    expect(box().style.right).toBe(standRight(260))
  })

  test('keeps the right edge it measured once the key element goes away', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    scope.run(() => useDockPopoverOpener(NAME, shallowRef(outside)))
    await mountPopover('side-dock')
    await openPopover()
    await vi.waitFor(() => expect(box().style.right).toBe(standRight(260)))

    key_ref.value = null
    content().style.width = '160px'
    await vi.waitFor(() => expect(box().getBoundingClientRect().width).toBeGreaterThan(150))

    expect(box().style.right).toBe(standRight(260))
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

describe('AnchoredPopover — dock geometry changes', () => {
  const dockGeometry = overridable({ box_top: 76, box_bottom: 0, box_start: 800, axis: 40 })

  test('a side-dock box follows a key near the top when the dock box top moves down', async () => {
    placeKey({ left: 260, top: 100 })
    geometry.value = dockGeometry()
    await mountPopover('side-dock')
    await openPopover()
    await vi.waitFor(() => expect(box().getBoundingClientRect().bottom).toBeCloseTo(140, 0))

    geometry.value = dockGeometry({ box_top: 126 })
    await nextTick()

    expect(box().getBoundingClientRect().bottom).toBeCloseTo(190, 0)
  })

  test('a side-dock box follows a key near the foot when the dock box bottom moves up', async () => {
    const key_top = window.innerHeight - 100
    placeKey({ left: 260, top: key_top })
    geometry.value = dockGeometry()
    await mountPopover('side-dock')
    await openPopover()
    await vi.waitFor(() =>
      expect(box().getBoundingClientRect().bottom).toBeCloseTo(key_top + 40, 0)
    )

    geometry.value = dockGeometry({ box_bottom: 30 })
    await nextTick()

    expect(box().getBoundingClientRect().bottom).toBeCloseTo(key_top + 40 - 30, 0)
  })

  test('a side-dock box follows its key when the dock axis moves', async () => {
    placeKey({ left: 260, top: 360 })
    geometry.value = dockGeometry()
    await mountPopover('side-dock')
    await openPopover()
    await vi.waitFor(() => expect(box().style.right).not.toBe(''))

    geometry.value = dockGeometry({ axis: 70 })
    await nextTick()

    expect(box().style.right).toBe(
      `calc(${document.documentElement.clientWidth - 290}px + var(--side-dock-pad) + var(--dock-popover-gap-beside))`
    )
  })

  test('a bottom-dock box re-places from the live key rect when the geometry changes', async () => {
    geometry.value = dockGeometry()
    await mountPopover('bottom-dock')
    await openPopover()

    placeKey({ left: 200, top: 400 })
    geometry.value = dockGeometry({ box_bottom: 30 })
    await nextTick()

    expect(box().getBoundingClientRect().right).toBeCloseTo(240, 0)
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
