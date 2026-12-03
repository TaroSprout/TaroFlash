import '@/styles/main.css'

import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref, shallowRef } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { PHONE, WIDE, resetViewport, setViewport } from '@tests/helpers/viewport'

const dock_geometry = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return shallowRef({
    side_dock_pad: 10,
    popover_gap_beside: 6,
    bottom_dock_edge: 8,
    bottom_dock_height: 60,
    popover_gap_above: 12
  })
})

import { animationFrom } from '@tests/helpers/motion-animation'
vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return {
    ...(await importOriginal()),
    useViewport: () => viewport,
    useDockGeometry: () => ({ geometry: dock_geometry })
  }
})

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

vi.mock('@/utils/animations/dock-slide', () => ({
  dockSlideIn: vi.fn((_el, done) => done()),
  dockSlideOut: vi.fn((_el, done) => done())
}))

vi.mock('@/utils/animations/popover', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    popoverFade: vi.fn(() => completingAnimation()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

import UiPopover from '@/components/ui-kit/popover.vue'
import { useLayerFocus } from '@/overlay/behaviors/focus'
import { useOverlayStore } from '@/overlay/stack'
import { useLayerContext } from '@/overlay/context'
import { playEnter, playLeave } from '@/utils/animations/overlay'
import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'
import { popoverFade, popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { OverlayLayer } from '@tests/support/overlay/layer/overlay-layer'
import { MountableOverlayLayer } from '@tests/support/overlay/layer/mountable-overlay-layer'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

let wrappers = []
let captured

const Inner = defineComponent({
  setup() {
    captured = useLayerContext()
    return () =>
      h('div', { 'data-testid': 'layer-inner' }, [
        h('button', { 'data-testid': 'layer-inner__button' }, 'inside')
      ])
  }
})

function mountLayer(props = {}, slot = () => h(Inner)) {
  const wrapper = MountableOverlayLayer.mount({
    attachTo: document.body,
    props: { open: false, weight: 'modal', ...props },
    slots: { default: slot },
    global: { stubs: { transition: false } }
  })
  wrappers.push(wrapper)
  return wrapper
}

function surfaces() {
  return OverlayLayer.every().map((layer) => layer.root.element)
}

function nodeOf(section) {
  return section.exists ? section.root.element : null
}

function inBody(testid) {
  return SlotProbe.in(null, testid, { from_body: true })
}

function surface() {
  return surfaces()[0] ?? null
}

beforeEach(() => {
  setActivePinia(createPinia())
  mountOverlayLayers()
  resetViewport()
  vi.clearAllMocks()
  captured = undefined
})

afterEach(() => {
  while (wrappers.length > 0) wrappers.pop().unmount()
  removeOverlayLayers()
})

describe('OverlayLayer open toggle', () => {
  test('renders nothing and registers nothing while closed', async () => {
    mountLayer()
    await flushPromises()

    expect(surface()).toBeNull()
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('opening registers the layer and renders its slot into the stack layer', async () => {
    const wrapper = mountLayer()

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(nodeOf(SlotProbe.in(OverlayLayer.named('stack'), 'layer-inner'))).not.toBeNull()
  })

  test('mounting already open registers the layer straight away', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(surface()).not.toBeNull()
  })

  test('closing leaves the stack and removes the surface after the leave motion', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(surface()).toBeNull()
  })

  test('unmounting while open leaves the stack', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    wrapper.unmount()
    wrappers = wrappers.filter((w) => w !== wrapper)

    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('opening twice in a row registers one layer', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('the registered layer carries its weight, placement, opener and closes_on', async () => {
    const opener = document.createElement('button')
    const placement = { base: 'center', sheet_below: '208' }
    mountLayer({
      open: true,
      weight: 'light',
      placement,
      opener: () => opener,
      closesOn: ['esc']
    })
    await flushPromises()

    const [layer] = useOverlayStore().layers
    expect(layer.weight).toBe('light')
    expect(layer.placement).toEqual(placement)
    expect(layer.opener()).toBe(opener)
    expect([...layer.closes_on]).toEqual(['esc'])
  })

  test('closes on esc, outside and close by default', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect([...useOverlayStore().layers[0].closes_on].sort((a, b) => a.localeCompare(b))).toEqual([
      'close',
      'esc',
      'outside'
    ])
  })

  test('the surface is recorded on the store layer', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect(useOverlayStore().layers[0].surface).toBe(surface())
  })
})

describe('OverlayLayer mounted already open', () => {
  test('a centred layer plays its enter motion and entered resolves', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect(playEnter).toHaveBeenCalledWith(expect.any(HTMLElement), 'pop', false)
    let entered = false
    void captured.entered.then(() => {
      entered = true
    })
    await flushPromises()
    expect(entered).toBe(true)
  })

  test('an anchored layer fades in', async () => {
    mountLayer({ open: true, weight: 'light', placement: { anchor: () => document.body } })
    await flushPromises()

    expect(popoverFade).toHaveBeenCalledWith(expect.any(HTMLElement), 0, 1, 100)
  })

  test('a layer below its sheet point slides in', async () => {
    setViewport(PHONE)
    mountLayer({
      open: true,
      weight: 'light',
      placement: { base: { anchor: () => document.body }, sheet_below: '208' }
    })
    await flushPromises()

    expect(dockSlideIn).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(Function))
  })
})

describe('OverlayLayer focus return without an opener', () => {
  test('closing returns focus to the element focused when the layer opened', async () => {
    const focus_host = mount(
      defineComponent({
        setup() {
          useLayerFocus()
          return () => null
        }
      })
    )
    wrappers.push(focus_host)
    const early = document.createElement('button')
    const trigger = document.createElement('button')
    document.body.append(early, trigger)
    early.focus()
    const wrapper = mountLayer({ open: false })
    trigger.focus()

    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(document.activeElement).not.toBe(trigger)

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(document.activeElement).toBe(trigger)
    early.remove()
    trigger.remove()
  })
})

describe('OverlayLayer events', () => {
  test('a store close emits update:open false then close with the reason', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    await useOverlayStore().requestClose(useOverlayStore().layers[0].id, 'esc')
    await flushPromises()

    expect(wrapper.emitted('update:open')).toEqual([[false]])
    expect(wrapper.emitted('close')).toEqual([['esc']])
  })

  test('a veto returning false keeps the layer open and emits nothing', async () => {
    const veto = vi.fn(() => false)
    const wrapper = mountLayer({ open: true, veto })
    await flushPromises()

    await useOverlayStore().requestClose(useOverlayStore().layers[0].id, 'esc')
    await flushPromises()

    expect(veto).toHaveBeenCalledWith('esc')
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('closing through the open prop emits no close event', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.emitted('update:open')).toBeUndefined()
  })

  test('after-leave fires once the leave motion has ended', async () => {
    let finish
    playLeave.mockReturnValueOnce(
      animationFrom(
        new Promise((resolve) => {
          finish = resolve
        })
      )
    )
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()
    expect(wrapper.emitted('after-leave')).toBeUndefined()
    expect(surface()).not.toBeNull()

    finish()
    await flushPromises()

    expect(wrapper.emitted('after-leave')).toHaveLength(1)
    expect(surface()).toBeNull()
  })
})

describe('OverlayLayer stacking', () => {
  test('a layer opened later paints above one opened earlier, by seq', async () => {
    const first = mountLayer({ open: true })
    await flushPromises()
    const second = mountLayer({ open: true })
    await flushPromises()

    const [first_surface, second_surface] = surfaces()
    const z = (el) => Number(getComputedStyle(el).zIndex)

    expect(first.mounted().exists()).toBe(true)
    expect(second.mounted().exists()).toBe(true)
    expect(z(second_surface)).toBeGreaterThan(z(first_surface))
    expect(z(first_surface)).toBe(useOverlayStore().layers[0].seq * 2)
  })

  test('an open layer reopened after another keeps climbing, taking a new seq', async () => {
    const first = mountLayer({ open: true })
    await flushPromises()
    mountLayer({ open: true })
    await flushPromises()
    const before = Number(getComputedStyle(surfaces()[0]).zIndex)

    await first.setProps({ open: false })
    await flushPromises()
    await first.setProps({ open: true })
    await flushPromises()

    const reopened = surfaces().at(-1)
    expect(Number(getComputedStyle(reopened).zIndex)).toBeGreaterThan(before)
  })
})

describe('OverlayLayer weight', () => {
  test('a modal surface does not opt into live scrolling', async () => {
    mountLayer({ open: true, weight: 'modal' })
    await flushPromises()

    expect(surface().hasAttribute('data-scroll-live')).toBe(false)
  })

  test('a light surface opts into live scrolling', async () => {
    mountLayer({ open: true, weight: 'light' })
    await flushPromises()

    expect(surface().hasAttribute('data-scroll-live')).toBe(true)
  })

  test('a passive layer never registers on the stack and renders in the toasts layer', async () => {
    const wrapper = mountLayer({ open: false, weight: 'passive' })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(nodeOf(OverlayLayer.in_slot(OverlayLayer.named('toasts')))).not.toBeNull()
    expect(nodeOf(OverlayLayer.in_slot(OverlayLayer.named('stack')))).toBeNull()
  })

  test('a passive layer goes away when open turns false', async () => {
    const wrapper = mountLayer({ open: true, weight: 'passive' })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(surface()).toBeNull()
  })

  test('a modal layer renders in the stack layer, below the toasts layer', async () => {
    mountLayer({ open: true, weight: 'modal' })
    await flushPromises()

    const stack = OverlayLayer.named('stack').root.element
    const toasts = OverlayLayer.named('toasts').root.element

    expect(stack.contains(surface())).toBe(true)
    expect(stack.compareDocumentPosition(toasts) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    )
  })
})

describe('OverlayLayer placement', () => {
  const sheet = { base: 'center', sheet_below: '208' }

  test('a plain centred layer resolves to center', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect(surface().dataset.placement).toBe('center')
  })

  test('the slot receives the resolved placement', async () => {
    mountLayer({ open: true, placement: sheet }, ({ placement }) =>
      h('span', { 'data-testid': 'slot-placement' }, placement)
    )
    await flushPromises()

    expect(inBody('slot-placement').root.element.textContent).toBe('center')
  })

  test('crossing the sheet point switches the placement in place, without a close or reopen', async () => {
    const wrapper = mountLayer({ open: true, placement: sheet }, ({ placement }) =>
      h('span', { 'data-testid': 'slot-placement' }, placement)
    )
    await flushPromises()
    const before = surface()
    const id = useOverlayStore().layers[0].id
    playEnter.mockClear()
    playLeave.mockClear()

    setViewport(PHONE)
    await flushPromises()

    expect(surface()).toBe(before)
    expect(before.dataset.placement).toBe('sheet')
    expect(inBody('slot-placement').root.element.textContent).toBe('sheet')
    expect(useOverlayStore().layers.map((layer) => layer.id)).toEqual([id])
    expect(playEnter).not.toHaveBeenCalled()
    expect(playLeave).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:open')).toBeUndefined()
  })

  test('the context placement follows the switch back above the point', async () => {
    mountLayer({ open: true, placement: sheet })
    await flushPromises()

    setViewport(PHONE)
    await flushPromises()
    expect(captured.placement.value).toBe('sheet')

    setViewport(WIDE)
    await flushPromises()
    expect(captured.placement.value).toBe('center')
  })

  test('a non-bleed sheet form rises on enter, a plain centre pops', async () => {
    const rising = mountLayer({ open: false, placement: sheet })
    await rising.setProps({ open: true })
    await flushPromises()
    expect(playEnter).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'rise', false)

    const popping = mountLayer({ open: false })
    await popping.setProps({ open: true })
    await flushPromises()
    expect(playEnter).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'pop', false)
  })

  test('a full-bleed sheet form pops, flagged as a sheet below its point', async () => {
    setViewport(PHONE)
    const wrapper = mountLayer({
      open: false,
      placement: { base: 'center', sheet_below: '208', full_bleed: true }
    })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(playEnter).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'pop', true)
  })

  describe('flush marker', () => {
    const tall_sheet = { base: 'center', sheet_below: '160x208' }

    test('is absent while the flush media does not match', async () => {
      mountLayer({ open: true, placement: tall_sheet })
      await flushPromises()

      expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    })

    test('is present once the flush media matches and follows it back off', async () => {
      mountLayer({ open: true, placement: tall_sheet })
      await flushPromises()

      setViewport(PHONE)
      await flushPromises()
      expect(surface().hasAttribute('data-sheet-flush')).toBe(true)

      setViewport(WIDE)
      await flushPromises()
      expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    })

    test('a height-only downgrade is a sheet placement without the flush marker', async () => {
      setViewport({ width: 1000, height: 800 })
      mountLayer({ open: true, placement: tall_sheet })
      await flushPromises()

      expect(surface().dataset.placement).toBe('sheet')
      expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    })

    test('a layer without a sheet point never carries the marker', async () => {
      mountLayer({ open: true })
      await flushPromises()

      expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    })

    test('no longer renders the sheet point attribute', async () => {
      mountLayer({ open: true, placement: sheet })
      await flushPromises()

      expect(surface().hasAttribute('data-sheet-below')).toBe(false)
    })
  })

  test('a centre base is marked as such and an anchored base as anchored', async () => {
    mountLayer({ open: true })
    mountLayer({
      open: true,
      weight: 'light',
      placement: { anchor: () => document.body }
    })
    await flushPromises()

    const [centre, anchored] = surfaces()
    expect(centre.dataset.placementBase).toBe('center')
    expect(anchored.dataset.placementBase).toBe('anchored')
    expect(anchored.dataset.placement).toBe('anchored')
  })

  test('an anchored layer that does not pop fades in', async () => {
    const anchor = document.createElement('button')
    document.body.appendChild(anchor)
    const wrapper = mountLayer({
      open: false,
      weight: 'light',
      placement: { anchor: () => anchor }
    })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(popoverFade).toHaveBeenCalledWith(expect.any(HTMLElement), 0, 1, 100)
    expect(popoverPopIn).not.toHaveBeenCalled()
    anchor.remove()
  })

  test('an anchored layer whose popover pops pops in and does not fade', async () => {
    const anchor = document.createElement('button')
    anchor.style.cssText = 'position: fixed; left: 300px; top: 300px; width: 80px; height: 30px;'
    document.body.appendChild(anchor)
    const wrapper = mountLayer(
      { open: false, weight: 'light', placement: { anchor: () => anchor } },
      () => h(UiPopover)
    )

    await wrapper.setProps({ open: true })
    await vi.waitFor(() => expect(popoverPopIn).toHaveBeenCalledWith(surface()))

    expect(popoverFade).not.toHaveBeenCalled()
    anchor.remove()
  })

  test('the popover look reaches the placement and a prop change updates it', async () => {
    const anchor = document.createElement('button')
    anchor.style.cssText = 'position: fixed; left: 300px; top: 300px; width: 80px; height: 30px;'
    document.body.appendChild(anchor)
    const fade_ms = ref(250)
    const wrapper = mountLayer(
      { open: false, weight: 'light', placement: { anchor: () => anchor } },
      () => h(UiPopover, { pop: false, transition_duration: fade_ms.value })
    )

    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(popoverFade).toHaveBeenLastCalledWith(expect.any(HTMLElement), 0, 1, 250)

    fade_ms.value = 400
    await flushPromises()
    await wrapper.setProps({ open: false })
    await flushPromises()
    expect(popoverFade).toHaveBeenLastCalledWith(expect.any(HTMLElement), 1, 0, 400)
    anchor.remove()
  })
})

describe('OverlayLayer anchored base below its sheet point', () => {
  const placement = { base: { anchor: () => document.body }, sheet_below: '208' }

  test('enters and leaves with the sheet slide, not the popover motion', async () => {
    setViewport(PHONE)
    const wrapper = mountLayer({ open: false, weight: 'light', placement })

    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(dockSlideIn).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(Function))
    expect(popoverFade).not.toHaveBeenCalled()
    expect(playEnter).not.toHaveBeenCalled()

    await wrapper.setProps({ open: false })
    await flushPromises()
    expect(dockSlideOut).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(Function))
  })

  test('a click on the sheet surface itself does not close it', async () => {
    setViewport(PHONE)
    const wrapper = mountLayer({ open: true, weight: 'light', placement })
    await flushPromises()

    surface().click()
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('OverlayLayer outside click on a centred surface', () => {
  test('a click on the surface itself closes the layer with reason outside', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    surface().click()
    await flushPromises()

    expect(wrapper.emitted('close')).toEqual([['outside']])
    expect(wrapper.emitted('update:open')).toEqual([[false]])
  })

  test('a click on the slot content leaves it open', async () => {
    const wrapper = mountLayer({ open: true })
    await flushPromises()

    inBody('layer-inner__button').root.element.click()
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('a layer that does not list outside stays open on a surface click', async () => {
    const wrapper = mountLayer({ open: true, closesOn: ['esc'] })
    await flushPromises()

    surface().click()
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('a click on an anchored surface does not close it', async () => {
    const wrapper = mountLayer({
      open: true,
      weight: 'light',
      placement: { anchor: () => document.body }
    })
    await flushPromises()

    surface().click()
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('OverlayLayer provided context', () => {
  test('entered resolves once the enter motion ends', async () => {
    const wrapper = mountLayer({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()

    let entered = false
    void captured.entered.then(() => {
      entered = true
    })
    await flushPromises()

    expect(entered).toBe(true)
  })

  test('entered stays pending until the enter motion finishes', async () => {
    let finish
    playEnter.mockReturnValueOnce(
      animationFrom(
        new Promise((resolve) => {
          finish = resolve
        })
      )
    )
    const wrapper = mountLayer({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()
    let entered = false
    void captured.entered.then(() => {
      entered = true
    })
    await flushPromises()
    expect(entered).toBe(false)

    finish()
    await flushPromises()

    expect(entered).toBe(true)
  })

  test('close removes the layer without consulting the veto', async () => {
    const veto = vi.fn(() => false)
    mountLayer({ open: true, veto })
    await flushPromises()

    captured.close('done')
    await flushPromises()

    expect(veto).not.toHaveBeenCalled()
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('dismiss runs the veto and closes when allowed', async () => {
    const veto = vi.fn(() => true)
    const wrapper = mountLayer({ open: true, veto })
    await flushPromises()

    captured.dismiss()
    await flushPromises()

    expect(veto).toHaveBeenCalledWith('close')
    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toEqual([['close']])
  })

  test('dismiss with a reason the layer does not list is ignored', async () => {
    mountLayer({ open: true, closesOn: ['esc'] })
    await flushPromises()

    captured.dismiss('outside')
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('onCloseRequest installs a veto that can block a later close request', async () => {
    mountLayer({ open: true })
    await flushPromises()
    const blocker = vi.fn(() => false)

    captured.onCloseRequest(blocker)
    captured.dismiss()
    await flushPromises()

    expect(blocker).toHaveBeenCalledWith('close')
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('the context placement is the resolved placement', async () => {
    mountLayer({ open: true })
    await flushPromises()

    expect(captured.placement.value).toBe('center')
  })

  test('the context placement option is the placement the layer was opened with', async () => {
    const placement = {
      base: 'center',
      sheet_below: '160x208',
      full_bleed: true,
      dialog_card_size: 'lg'
    }
    mountLayer({ open: true, placement })
    await flushPromises()

    expect(captured.placement_option.value).toEqual(placement)
  })
})

describe('OverlayLayer layerId binding', () => {
  function addRecord(id = 'bound-layer', overrides = {}) {
    return useOverlayStore().add({
      id,
      weight: 'light',
      placement: 'center',
      opener: () => undefined,
      closes_on: new Set(['esc', 'outside', 'close']),
      ...overrides
    })
  }

  test('renders nothing until the bound record exists in the store', async () => {
    mountLayer({ layerId: 'bound-layer' })
    await flushPromises()
    expect(surface()).toBeNull()

    addRecord()
    await flushPromises()

    expect(surface()).not.toBeNull()
    expect(surface().dataset.overlayId).toBe('bound-layer')
  })

  test('never registers a record of its own, even when open is true', async () => {
    addRecord()
    mountLayer({ layerId: 'bound-layer', open: true })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('removing the record removes the surface', async () => {
    addRecord()
    mountLayer({ layerId: 'bound-layer' })
    await flushPromises()

    useOverlayStore().remove('bound-layer')
    await flushPromises()

    expect(surface()).toBeNull()
  })

  test('unmounting leaves the record in the store', async () => {
    addRecord()
    const wrapper = mountLayer({ layerId: 'bound-layer' })
    await flushPromises()

    wrapper.unmount()
    wrappers = wrappers.filter((w) => w !== wrapper)

    expect(useOverlayStore().find('bound-layer')).toBeDefined()
  })

  test('toggling open does not add or remove the bound record', async () => {
    addRecord()
    const wrapper = mountLayer({ layerId: 'bound-layer', open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(useOverlayStore().find('bound-layer')).toBeDefined()
  })

  test('the surface z-index follows the record seq', async () => {
    const record = addRecord()
    mountLayer({ layerId: 'bound-layer' })
    await flushPromises()

    expect(surface().style.zIndex).toBe(String(record.seq * 2))
  })

  test('a record re-added under the same id restacks the surface by its new seq', async () => {
    const first = addRecord()
    mountLayer({ layerId: 'bound-layer' })
    await flushPromises()
    useOverlayStore().remove('bound-layer')
    addRecord('other-layer')
    const second = addRecord()
    await flushPromises()

    expect(second.seq).toBeGreaterThan(first.seq)
    expect(surface().style.zIndex).toBe(String(second.seq * 2))
  })
})

describe('OverlayLayer keepMounted', () => {
  test('keeps the surface and slot in the DOM while closed, hidden', async () => {
    mountLayer({ keepMounted: true })
    await flushPromises()

    expect(surface()).not.toBeNull()
    expect(nodeOf(inBody('layer-inner'))).not.toBeNull()
    expect(surface().style.display).toBe('none')
  })

  test('opening shows the surface and registers the layer', async () => {
    const wrapper = mountLayer({ keepMounted: true })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(surface().style.display).not.toBe('none')
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('closing hides the surface without unmounting the slot content', async () => {
    const wrapper = mountLayer({ keepMounted: true, open: true })
    await flushPromises()
    const before = nodeOf(inBody('layer-inner'))

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(surface().style.display).toBe('none')
    expect(nodeOf(inBody('layer-inner'))).toBe(before)
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('does not play an enter motion for a layer that never opened', async () => {
    mountLayer({ keepMounted: true })
    await flushPromises()

    expect(playEnter).not.toHaveBeenCalled()
  })

  test('plays the enter motion on open and the leave motion on close', async () => {
    const wrapper = mountLayer({ keepMounted: true })
    await flushPromises()

    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(playEnter).toHaveBeenCalledOnce()

    await wrapper.setProps({ open: false })
    await flushPromises()
    expect(playLeave).toHaveBeenCalledOnce()
  })

  test('emits after-leave once the leave motion has ended', async () => {
    const wrapper = mountLayer({ keepMounted: true, open: true })
    await flushPromises()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(wrapper.emitted('after-leave')).toHaveLength(1)
  })

  test('without keepMounted a closed surface is not in the DOM', async () => {
    mountLayer()
    await flushPromises()

    expect(surface()).toBeNull()
  })
})

describe('OverlayLayer docked placement', () => {
  const side = shallowRef('left')
  let anchor

  function docked() {
    return { kind: 'docked', anchor: () => anchor, side: () => side.value }
  }

  beforeEach(() => {
    side.value = 'left'
    anchor = document.createElement('button')
    anchor.style.cssText = 'position: fixed; left: 300px; top: 300px; width: 80px; height: 30px;'
    document.body.appendChild(anchor)
  })

  afterEach(() => anchor.remove())

  test('resolves to docked', async () => {
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    expect(surface().dataset.placement).toBe('docked')
    expect(captured.placement.value).toBe('docked')
  })

  test('positions beside the anchor with the dock pad and beside gap', async () => {
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    expect(surface().getBoundingClientRect().right).toBeCloseTo(300 - 16, 0)
  })

  test('an above side rests its bottom at the dock clearance', async () => {
    side.value = 'above'
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    expect(surface().style.bottom).toBe('80px')
  })

  test('an undefined side shows nothing, though the layer is registered', async () => {
    side.value = undefined
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    expect(surface()).toBeNull()
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('the surface appears once the side becomes defined', async () => {
    side.value = undefined
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    side.value = 'left'
    await flushPromises()

    expect(surface()).not.toBeNull()
  })

  test('pops in after placement and pops out on leave, never fading', async () => {
    const wrapper = mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    expect(popoverPopIn).toHaveBeenCalledOnce()
    expect(popoverFade).not.toHaveBeenCalled()

    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(popoverPopOut).toHaveBeenCalledOnce()
  })

  describe('motion', () => {
    function motion() {
      return {
        enter: vi.fn((_el, done) => done()),
        leave: vi.fn((_el, done) => done())
      }
    }

    test('hands the surface to motion.enter after placement instead of popping in', async () => {
      const layer_motion = motion()
      mountLayer({ open: true, weight: 'light', placement: docked(), motion: layer_motion })
      await flushPromises()

      expect(layer_motion.enter).toHaveBeenCalledOnce()
      expect(layer_motion.enter).toHaveBeenCalledWith(surface(), expect.any(Function))
      expect(surface().getBoundingClientRect().right).toBeCloseTo(300 - 16, 0)
      expect(popoverPopIn).not.toHaveBeenCalled()
    })

    test('keeps the surface hidden until the anchor places it, then clears the hiding', async () => {
      const anchor_ref = shallowRef(null)
      let opacity_at_enter
      const layer_motion = {
        enter: vi.fn((el, done) => {
          opacity_at_enter = el.style.opacity
          done()
        }),
        leave: vi.fn((_el, done) => done())
      }
      mountLayer({
        open: true,
        weight: 'light',
        placement: { kind: 'docked', anchor: () => anchor_ref.value, side: () => side.value },
        motion: layer_motion
      })
      await flushPromises()

      expect(surface().style.opacity).toBe('0')
      expect(layer_motion.enter).not.toHaveBeenCalled()

      anchor_ref.value = anchor
      await flushPromises()

      expect(layer_motion.enter).toHaveBeenCalledOnce()
      expect(surface().style.opacity).toBe('')
      expect(opacity_at_enter).toBe('')
    })

    test('hands the surface to motion.leave on close instead of popping out', async () => {
      const layer_motion = motion()
      const wrapper = mountLayer({
        open: true,
        weight: 'light',
        placement: docked(),
        motion: layer_motion
      })
      await flushPromises()

      await wrapper.setProps({ open: false })
      await flushPromises()

      expect(layer_motion.leave).toHaveBeenCalledOnce()
      expect(layer_motion.leave).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(Function))
      expect(popoverPopOut).not.toHaveBeenCalled()
    })

    test('an anchored layer ignores motion', async () => {
      const layer_motion = motion()
      const wrapper = mountLayer({
        open: false,
        weight: 'light',
        placement: { anchor: () => anchor },
        motion: layer_motion
      })

      await wrapper.setProps({ open: true })
      await flushPromises()
      await wrapper.setProps({ open: false })
      await flushPromises()

      expect(layer_motion.enter).not.toHaveBeenCalled()
      expect(layer_motion.leave).not.toHaveBeenCalled()
    })
  })

  test('a click on a docked surface does not close it', async () => {
    mountLayer({ open: true, weight: 'light', placement: docked() })
    await flushPromises()

    surface().click()
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
  })
})
