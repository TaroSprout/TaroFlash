import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, effectScope, h, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import '@/styles/main.css'
import { setKeyboardOpen } from '../../../../helpers/keyboard-open-mock'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

const { answer, geometry } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return {
    answer: shallowRef(null),
    geometry: shallowRef({
      side_dock_pad: 10,
      popover_gap_beside: 6,
      bottom_dock_edge: 8,
      bottom_dock_height: 60,
      popover_gap_above: 12
    })
  }
})

import { animationFrom } from '@tests/helpers/motion-animation'
vi.mock('@/layout-context/context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return {
    ...(await importOriginal()),
    useLayoutContext: () => ({ answer }),
    useViewport: () => viewport,
    useDockGeometry: () => ({ geometry })
  }
})

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/utils/animations/popover', async (importOriginal) => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    ...(await importOriginal()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

import { AnchoredPopover } from '@tests/support/components/layout-kit/anchored-popover/anchored-popover'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { OverlayLayer } from '@tests/support/overlay/layer/overlay-layer'
import { popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import { openDockPopover, useDockKeyNames, useDockPopover } from '@/composables/dock/popovers'
import { useOverlayStore } from '@/overlay/stack'

const NAME = 'test-popover'
const BESIDE = 16
const ABOVE = 80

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

const elementOf = (section) => (section.exists ? section.root.element : null)
const box = () => elementOf(new AnchoredPopover(null))
const content = () => elementOf(SlotProbe.in(null, 'popover-content', { from_body: true }))
const surface = () => elementOf(new OverlayLayer(null))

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
  answer.value = mode === null ? null : { layout_mode: mode }
  wrapper = AnchoredPopover.mount({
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

  test('renders its slot inside the scroller and content wrappers once the popover opens', async () => {
    await mountPopover()

    await openPopover()

    const popover = new AnchoredPopover(null)
    const scroller = popover.scroller.element
    const body = popover.content.element
    expect(scroller.contains(body)).toBe(true)
    expect(body.contains(content())).toBe(true)
  })

  test('renders through the overlay layer in the stack layer', async () => {
    await mountPopover()

    await openPopover()

    const stack = OverlayLayer.named('stack').root.element
    expect(stack.contains(surface())).toBe(true)
    expect(surface().contains(box())).toBe(true)
  })

  test('the overlay surface is docked and tied to the store layer', async () => {
    await mountPopover()

    await openPopover()

    const [layer] = useOverlayStore().layers
    expect(surface().dataset.placement).toBe('docked')
    expect(surface().dataset.overlayId).toBe(layer.id)
  })

  test('never renders before the layout is measured, even while the popover is open', async () => {
    await mountPopover(null)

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
    expect(surface().style.zIndex).toBe(String(layer.seq * 2))
  })

  test('emits after-leave once the pop-out finishes, not before', async () => {
    let finish
    popoverPopOut.mockReturnValueOnce(animationFrom(new Promise((resolve) => (finish = resolve))))
    await mountPopover()
    await openPopover()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(wrapper.emitted('after-leave')).toBeUndefined()

    finish()
    await flushPromises()
    expect(wrapper.emitted('after-leave')).toHaveLength(1)
  })
})

describe('AnchoredPopover — motion', () => {
  function motion() {
    return {
      enter: vi.fn((_el, done) => done()),
      leave: vi.fn((_el, done) => done())
    }
  }

  test('forwards motion to the layer, replacing the pop-in and pop-out', async () => {
    const popover_motion = motion()
    await mountPopover('side-dock', { motion: popover_motion })

    await openPopover()
    expect(popover_motion.enter).toHaveBeenCalledWith(surface(), expect.any(Function))
    expect(popoverPopIn).not.toHaveBeenCalled()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(popover_motion.leave).toHaveBeenCalledOnce()
    expect(popoverPopOut).not.toHaveBeenCalled()
  })

  test('without motion it keeps the pop', async () => {
    await mountPopover('side-dock')

    await openPopover()

    expect(popoverPopIn).toHaveBeenCalledOnce()
  })
})

describe('AnchoredPopover — bottom dock placement', () => {
  test('right-aligns the surface to its key', async () => {
    await mountPopover('bottom-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().right).toBeCloseTo(300, 0)
  })

  test('rests its bottom the dock clearance above the viewport foot', async () => {
    await mountPopover('bottom-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight - ABOVE, 0)
    expect(surface().style.getPropertyValue('--screen-fit-reserve')).toBe(`${ABOVE}px`)
  })

  test('keeps a 24px margin when the key sits near the left edge', async () => {
    placeKey({ left: 0, top: 400 })
    await mountPopover('bottom-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().left).toBeCloseTo(24, 0)
  })

  test('keeps a 24px margin when the key sits past the right edge', async () => {
    placeKey({ left: window.innerWidth + 400, top: 400 })
    await mountPopover('bottom-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().right).toBeCloseTo(window.innerWidth - 24, 0)
  })

  test('re-places when the key moves', async () => {
    await mountPopover('bottom-dock')
    await openPopover()
    expect(surface().getBoundingClientRect().right).toBeCloseTo(300, 0)

    placeKey({ left: 200, top: 400 })

    await vi.waitFor(() => expect(surface().getBoundingClientRect().right).toBeCloseTo(240, 0))
  })
})

describe('AnchoredPopover — side dock placement', () => {
  test('stands its right edge the dock pad plus beside gap left of its key', async () => {
    await mountPopover('side-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().right).toBeCloseTo(260 - BESIDE, 0)
  })

  test('bottom-aligns the surface to its key', async () => {
    placeKey({ left: 260, top: 360 })
    await mountPopover('side-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().bottom).toBeCloseTo(400, 0)
  })

  test('keeps a 24px margin when the key sits near the top', async () => {
    placeKey({ left: 260, top: 0, height: 20 })
    await mountPopover('side-dock')

    await openPopover()

    expect(surface().getBoundingClientRect().top).toBeCloseTo(24, 0)
  })

  test('writes no bottom offset', async () => {
    await mountPopover('side-dock')

    await openPopover()

    expect(surface().style.bottom).toBe('')
  })

  test('re-places when the layout flips from bottom to side dock', async () => {
    await mountPopover('bottom-dock')
    await openPopover()

    answer.value = { layout_mode: 'side-dock' }
    await flushPromises()

    expect(box().dataset.side).toBe('left')
    await vi.waitFor(() =>
      expect(surface().getBoundingClientRect().right).toBeCloseTo(260 - BESIDE, 0)
    )
  })

  test('hides when the layout answer is lost while open', async () => {
    await mountPopover('side-dock')
    await openPopover()

    answer.value = null
    await flushPromises()

    expect(box()).toBeNull()
  })
})

describe('AnchoredPopover — keyboard', () => {
  test('a bottom-dock popover closes when the keyboard opens and its key unmounts', async () => {
    await mountPopover('bottom-dock')
    await openPopover()
    expect(box()).not.toBeNull()

    setKeyboardOpen(true)
    key_ref.value = null
    await vi.waitFor(() => expect(box()).toBeNull())

    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('a bottom-dock popover stays open when the keyboard opens and its key remains', async () => {
    await mountPopover('bottom-dock')
    await openPopover()

    setKeyboardOpen(true)
    await flushPromises()

    expect(box()).not.toBeNull()
  })
})

describe('AnchoredPopover — keep_mounted', () => {
  test('keeps the surface and its slot in the DOM while closed', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })

    expect(box()).not.toBeNull()
    expect(content()).not.toBeNull()
  })

  test('hides the surface while closed and shows it once open', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })
    expect(surface().style.display).toBe('none')

    await openPopover()

    expect(surface().style.display).not.toBe('none')
  })

  test('hides the surface once the popover has closed', async () => {
    await mountPopover('bottom-dock', { keep_mounted: true })
    await openPopover()

    useOverlayStore().closeAll()
    await flushPromises()

    expect(box()).not.toBeNull()
    expect(surface().style.display).toBe('none')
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
    expect(popoverPopIn).not.toHaveBeenCalled()

    await openPopover()
    expect(popoverPopIn).toHaveBeenCalledOnce()

    useOverlayStore().closeAll()
    await flushPromises()
    expect(popoverPopOut).toHaveBeenCalledOnce()
  })

  test('emits after-leave once the close animation finishes, not before', async () => {
    let finish
    popoverPopOut.mockReturnValueOnce(animationFrom(new Promise((resolve) => (finish = resolve))))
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
