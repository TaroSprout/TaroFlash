import '@/styles/main.css'

import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'

const { medias } = vi.hoisted(() => ({ medias: {} }))

vi.mock('@/composables/ui/media-query', async (importOriginal) => {
  const { ref } = await import('vue')
  return { ...(await importOriginal()), useMediaQuery: (media) => (medias[media] ??= ref(false)) }
})

vi.mock('@/utils/animations/overlay', () => ({
  playEnter: vi.fn(() => ({ done: Promise.resolve() })),
  playLeave: vi.fn(() => ({ done: Promise.resolve() }))
}))

vi.mock('@/utils/animations/dock-slide', () => ({
  dockSlideIn: vi.fn((_el, done) => done()),
  dockSlideOut: vi.fn((_el, done) => done())
}))

vi.mock('@/utils/animations/popover', () => ({
  popoverFade: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

import OverlayLayer from '@/overlay/layer.vue'
import { useOverlayStore } from '@/overlay/stack'
import { useLayerContext } from '@/overlay/context'
import { sheetPointMedia } from '@/overlay/placement/sheet-points'
import { playEnter, playLeave } from '@/utils/animations/overlay'
import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'
import { popoverFade, popoverPopIn } from '@/utils/animations/popover'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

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
  const wrapper = mount(OverlayLayer, {
    attachTo: document.body,
    props: { open: false, ...props },
    slots: { default: slot },
    global: { stubs: { transition: false } }
  })
  wrappers.push(wrapper)
  return wrapper
}

function surfaces() {
  return [...document.querySelectorAll('[data-testid="overlay-layer"]')]
}

function surface() {
  return surfaces()[0] ?? null
}

beforeEach(() => {
  setActivePinia(createPinia())
  mountOverlayLayers()
  for (const key of Object.keys(medias)) delete medias[key]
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
    expect(
      document.querySelector('[data-overlay-layer="stack"] [data-testid="layer-inner"]')
    ).not.toBeNull()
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
    playLeave.mockReturnValueOnce({
      done: new Promise((resolve) => {
        finish = resolve
      })
    })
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

    expect(first.exists()).toBe(true)
    expect(second.exists()).toBe(true)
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
    expect(
      document.querySelector('[data-overlay-layer="toasts"] [data-testid="overlay-layer"]')
    ).not.toBeNull()
    expect(
      document.querySelector('[data-overlay-layer="stack"] [data-testid="overlay-layer"]')
    ).toBeNull()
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

    const stack = document.querySelector('[data-overlay-layer="stack"]')
    const toasts = document.querySelector('[data-overlay-layer="toasts"]')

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

    expect(document.querySelector('[data-testid="slot-placement"]').textContent).toBe('center')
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

    medias[sheetPointMedia('208')].value = true
    await flushPromises()

    expect(surface()).toBe(before)
    expect(before.dataset.placement).toBe('sheet')
    expect(document.querySelector('[data-testid="slot-placement"]').textContent).toBe('sheet')
    expect(useOverlayStore().layers.map((layer) => layer.id)).toEqual([id])
    expect(playEnter).not.toHaveBeenCalled()
    expect(playLeave).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:open')).toBeUndefined()
  })

  test('the context placement follows the switch back above the point', async () => {
    mountLayer({ open: true, placement: sheet })
    await flushPromises()

    medias[sheetPointMedia('208')].value = true
    await flushPromises()
    expect(captured.placement.value).toBe('sheet')

    medias[sheetPointMedia('208')].value = false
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
    medias[sheetPointMedia('208')] = { value: true }
    const wrapper = mountLayer({
      open: false,
      placement: { base: 'center', sheet_below: '208', full_bleed: true }
    })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(playEnter).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'pop', true)
  })

  test('the surface exposes the sheet point it switches at', async () => {
    mountLayer({ open: true, placement: sheet })
    await flushPromises()

    expect(surface().dataset.sheetBelow).toBe('208')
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

  test('an anchored layer fades in when it does not pop and pops in when it does', async () => {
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
})

describe('OverlayLayer anchored base below its sheet point', () => {
  const placement = { base: { anchor: () => document.body }, sheet_below: '208' }

  test('enters and leaves with the sheet slide, not the popover motion', async () => {
    medias[sheetPointMedia('208')] = ref(true)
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
    medias[sheetPointMedia('208')] = ref(true)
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

    document.querySelector('[data-testid="layer-inner__button"]').click()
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
    playEnter.mockReturnValueOnce({
      done: new Promise((resolve) => {
        finish = resolve
      })
    })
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
})
