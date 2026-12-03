import '@/styles/main.css'

import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, markRaw, ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { PHONE, resetViewport, setViewport } from '@tests/helpers/viewport'

import { animationFrom } from '@tests/helpers/motion-animation'
vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { ...(await importOriginal()), useViewport: () => viewport }
})

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

vi.mock('@/utils/animations/fade', () => ({
  fadeEnter: vi.fn((_el, done) => done()),
  fadeLeave: vi.fn((_el, done) => done())
}))

vi.mock('@/platform/scroll-lock', () => ({
  useScrollLock: () => ({ lock: vi.fn(), unlock: vi.fn() })
}))

vi.mock('@/stores/shortcuts', () => ({
  useShortcuts: () => ({ register: vi.fn(), clearScope: vi.fn(), dispose: vi.fn() })
}))

import { useOverlayStore } from '@/overlay/stack'
import { useLayerContext } from '@/overlay/context'
import { playEnter, playLeave } from '@/utils/animations/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { makeLayerInit } from '@tests/fixtures/overlay'
import { OverlayHost } from '@tests/support/overlay/host/overlay-host'
import { OverlayLayer } from '@tests/support/overlay/layer/overlay-layer'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const EntryComponent = defineComponent({
  name: 'EntryComponent',
  setup() {
    const { dismiss, close } = useLayerContext()
    return () =>
      h('div', { 'data-testid': 'entry-content' }, [
        h('button', { 'data-testid': 'entry-dismiss', onClick: () => dismiss() }, 'dismiss'),
        h('button', { 'data-testid': 'entry-close', onClick: () => close('done') }, 'close')
      ])
  }
})

const EnteredMarkerComponent = defineComponent({
  name: 'EnteredMarkerComponent',
  setup() {
    const { entered } = useLayerContext()
    const is_entered = ref(false)
    void entered.then(() => {
      is_entered.value = true
    })
    return () =>
      h('div', {
        'data-testid': 'entry-content',
        'data-entered': String(is_entered.value)
      })
  }
})

let wrapper

function openModal(store, id = 'e1', overrides = {}) {
  let settled
  const result = new Promise((resolve) => {
    settled = resolve
  })

  store.add({
    id,
    weight: 'modal',
    placement: 'center',
    closes_on: new Set(['esc', 'outside', 'close']),
    mount: { component: markRaw(EntryComponent), props: {}, settle: settled },
    ...overrides
  })

  return result
}

function nodeOf(section) {
  return section?.exists ? section.root.element : null
}

function surfaceFor(id) {
  return nodeOf(OverlayLayer.with_id(id))
}

function backdrop() {
  return nodeOf(wrapper.backdrop)
}

async function mountHost() {
  wrapper = OverlayHost.mount({
    attachTo: document.body,
    global: { stubs: { transition: false, 'transition-group': false } }
  })
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  mountOverlayLayers()
  playEnter.mockClear()
  playLeave.mockClear()
  fadeEnter.mockClear()
  fadeLeave.mockClear()
  resetViewport()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  removeOverlayLayers()
  document.documentElement.removeAttribute('data-motion')
})

describe('OverlayHost rendering', () => {
  test('renders each opened layer into the stack layer', async () => {
    openModal(useOverlayStore())

    await mountHost()

    const stack = OverlayLayer.named('stack')
    expect(nodeOf(SlotProbe.in(stack, 'entry-content'))).not.toBeNull()
  })

  test('a layer opened after the host mounted renders too', async () => {
    await mountHost()

    openModal(useOverlayStore())
    await flushPromises()

    expect(surfaceFor('e1')).not.toBeNull()
  })

  test('a declared light layer with no mount renders nothing in the host', async () => {
    const store = useOverlayStore()
    await mountHost()

    store.add(makeLayerInit('pop'))
    await flushPromises()

    expect(OverlayLayer.every()).toHaveLength(0)
  })

  test('the surface records its resolved placement and weight', async () => {
    openModal(useOverlayStore(), 'e1', { placement: { base: 'center', sheet_below: '208' } })

    await mountHost()

    const surface = surfaceFor('e1')
    expect(surface.dataset.placement).toBe('center')
    expect(surface.dataset.weight).toBe('modal')
    expect(surface.hasAttribute('data-sheet-flush')).toBe(false)
  })

  test('the surface placement flips to sheet below its point without reopening the layer', async () => {
    const store = useOverlayStore()
    openModal(store, 'e1', { placement: { base: 'center', sheet_below: '208' } })
    await mountHost()
    const before = surfaceFor('e1')

    setViewport(PHONE)
    await flushPromises()

    expect(surfaceFor('e1')).toBe(before)
    expect(before.dataset.placement).toBe('sheet')
    expect(store.layers).toHaveLength(1)
  })

  test('a later layer paints above an earlier one, in seq order', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    openModal(store, 'b')
    await flushPromises()

    const z = (id) => Number(getComputedStyle(surfaceFor(id)).zIndex)

    expect(z('b')).toBeGreaterThan(z('a'))
  })
})

describe('OverlayHost dim', () => {
  test('no dim without a modal layer', async () => {
    await mountHost()

    expect(backdrop()).toBeNull()
  })

  test('a light layer alone does not dim', async () => {
    const store = useOverlayStore()
    await mountHost()

    store.add(makeLayerInit('pop'))
    await flushPromises()

    expect(backdrop()).toBeNull()
  })

  test('opening a modal displaces a light layer and dims the page', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    store.add(makeLayerInit('pop', { onClose }))
    await mountHost()
    expect(backdrop()).toBeNull()

    openModal(store)
    await flushPromises()

    expect(onClose).toHaveBeenCalledWith('displaced')
    expect(backdrop()).not.toBeNull()
  })

  test('the dim sits directly under the top modal and moves with it', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    const first = Number(getComputedStyle(backdrop()).zIndex)
    expect(first).toBe(Number(getComputedStyle(surfaceFor('a')).zIndex) - 1)

    openModal(store, 'b')
    await flushPromises()

    expect(Number(getComputedStyle(backdrop()).zIndex)).toBe(
      Number(getComputedStyle(surfaceFor('b')).zIndex) - 1
    )
    expect(Number(getComputedStyle(backdrop()).zIndex)).toBeGreaterThan(first)
  })

  test('the dim drops back under the lower modal when the top one closes', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    openModal(store, 'b')
    await flushPromises()

    store.remove('b')
    await flushPromises()

    expect(Number(getComputedStyle(backdrop()).zIndex)).toBe(
      Number(getComputedStyle(surfaceFor('a')).zIndex) - 1
    )
  })

  test('a click on the dim asks the top modal to close with reason outside', async () => {
    const store = useOverlayStore()
    const onCloseA = vi.fn()
    const onCloseB = vi.fn()
    openModal(store, 'a', { onClose: onCloseA })
    await mountHost()
    openModal(store, 'b', { onClose: onCloseB })
    await flushPromises()

    backdrop().click()
    await flushPromises()

    expect(onCloseB).toHaveBeenCalledWith('outside')
    expect(onCloseA).not.toHaveBeenCalled()
  })

  test('a click on the dim targets the top modal even with a light layer above it', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    openModal(store, 'modal', { onClose })
    await mountHost()
    store.add(makeLayerInit('pop'))
    await flushPromises()

    backdrop().click()
    await flushPromises()

    expect(onClose).toHaveBeenCalledWith('outside')
  })

  test.each(['lean', 'minimal'])('data-motion="%s": dims without blurring', async (tier) => {
    document.documentElement.setAttribute('data-motion', tier)
    openModal(useOverlayStore())

    await mountHost()

    const style = getComputedStyle(backdrop())
    expect(style.backgroundColor).toBe('oklab(0 0 0 / 0.1)')
    expect(style.backdropFilter).toBe('none')
  })

  test('data-motion="full": dims and blurs', async () => {
    document.documentElement.setAttribute('data-motion', 'full')
    openModal(useOverlayStore())

    await mountHost()

    const style = getComputedStyle(backdrop())
    expect(style.backgroundColor).toBe('oklab(0 0 0 / 0.1)')
    expect(style.backdropFilter).toBe('blur(4px)')
  })
})

describe('OverlayHost close pipeline', () => {
  test('dismiss with no veto removes the layer', async () => {
    const store = useOverlayStore()
    openModal(store)
    await mountHost()

    SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-dismiss').root.element.click()
    await flushPromises()

    expect(store.layers).toHaveLength(0)
  })

  test('a veto returning false keeps the layer on the stack', async () => {
    const store = useOverlayStore()
    const veto = vi.fn().mockResolvedValue(false)
    openModal(store, 'e1', { veto })
    await mountHost()

    SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-dismiss').root.element.click()
    await flushPromises()

    expect(veto).toHaveBeenCalledWith('close')
    expect(store.layers).toHaveLength(1)
  })

  test('a veto returning true lets the close through', async () => {
    const store = useOverlayStore()
    openModal(store, 'e1', { veto: vi.fn().mockResolvedValue(true) })
    await mountHost()

    SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-dismiss').root.element.click()
    await flushPromises()

    expect(store.layers).toHaveLength(0)
  })

  test('close(outcome) removes the layer and settles it without consulting the veto', async () => {
    const store = useOverlayStore()
    const veto = vi.fn().mockResolvedValue(false)
    const result = openModal(store, 'e1', { veto })
    await mountHost()

    SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-close').root.element.click()
    await flushPromises()

    expect(veto).not.toHaveBeenCalled()
    expect(store.layers).toHaveLength(0)
    await expect(result).resolves.toBe('done')
  })
})

describe('OverlayHost motion', () => {
  test('the entered promise resolves only once the enter motion finishes', async () => {
    let resolveDone
    playEnter.mockReturnValueOnce(
      animationFrom(
        new Promise((resolve) => {
          resolveDone = resolve
        })
      )
    )
    await mountHost()
    const store = useOverlayStore()
    store.add({
      id: 'e1',
      weight: 'modal',
      placement: 'center',
      closes_on: new Set(['esc']),
      mount: { component: markRaw(EnteredMarkerComponent), props: {}, settle: () => {} }
    })
    await flushPromises()

    expect(
      SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-content').root.element.dataset.entered
    ).toBe('false')

    resolveDone()
    await flushPromises()
    await flushPromises()

    expect(
      SlotProbe.in(OverlayLayer.with_id('e1'), 'entry-content').root.element.dataset.entered
    ).toBe('true')
  })

  test('a closing layer stays rendered until its leave motion ends', async () => {
    const store = useOverlayStore()
    let resolveDone
    playLeave.mockReturnValueOnce(
      animationFrom(
        new Promise((resolve) => {
          resolveDone = resolve
        })
      )
    )
    openModal(store)
    await mountHost()

    store.remove('e1')
    await flushPromises()

    expect(surfaceFor('e1')).not.toBeNull()

    resolveDone()
    await flushPromises()
    await flushPromises()

    expect(surfaceFor('e1')).toBeNull()
  })

  test('the dim fades out with the last modal rather than lingering', async () => {
    const store = useOverlayStore()
    openModal(store)
    await mountHost()

    store.remove('e1')

    await vi.waitFor(() => expect(backdrop()).toBeNull())
  })

  test('the dim fades in when a modal opens', async () => {
    await mountHost()

    openModal(useOverlayStore())
    await flushPromises()

    expect(fadeEnter).toHaveBeenCalledWith(backdrop(), expect.any(Function))
  })

  test('the dim stays rendered until its fade out completes', async () => {
    const store = useOverlayStore()
    let finishFade
    fadeLeave.mockImplementationOnce((_el, done) => {
      finishFade = done
    })
    openModal(store)
    await mountHost()

    store.remove('e1')
    await flushPromises()

    expect(fadeLeave).toHaveBeenCalledOnce()
    expect(backdrop()).not.toBeNull()

    finishFade()
    await flushPromises()

    expect(backdrop()).toBeNull()
  })

  test('a layer opened on the stack plays its enter motion', async () => {
    await mountHost()

    openModal(useOverlayStore())
    await flushPromises()

    expect(playEnter).toHaveBeenCalledWith(expect.any(HTMLElement), 'pop', false)
  })

  test('a sheet-form placement leaves with the rise motion off a sheet', async () => {
    const store = useOverlayStore()
    openModal(store, 'e1', { placement: { base: 'center', sheet_below: '208' } })
    await mountHost()

    store.remove('e1')
    await flushPromises()

    expect(playLeave).toHaveBeenCalledWith(expect.any(HTMLElement), 'rise', false)
  })

  test('a sheet-form placement leaves as a sheet once the viewport is below its point', async () => {
    const store = useOverlayStore()
    openModal(store, 'e1', { placement: { base: 'center', sheet_below: '208' } })
    await mountHost()
    setViewport(PHONE)
    await flushPromises()

    store.remove('e1')
    await flushPromises()

    expect(playLeave).toHaveBeenCalledWith(expect.any(HTMLElement), 'rise', true)
  })

  test('a full-bleed sheet placement leaves with the pop motion', async () => {
    const store = useOverlayStore()
    openModal(store, 'e1', {
      placement: { base: 'center', sheet_below: '208', full_bleed: true }
    })
    await mountHost()

    store.remove('e1')
    await flushPromises()

    expect(playLeave).toHaveBeenCalledWith(expect.any(HTMLElement), 'pop', false)
  })

  test('a plain centred placement leaves with the pop motion', async () => {
    const store = useOverlayStore()
    openModal(store)
    await mountHost()

    store.remove('e1')
    await flushPromises()

    expect(playLeave).toHaveBeenCalledWith(expect.any(HTMLElement), 'pop', false)
  })
})

describe('OverlayHost recede wiring', () => {
  test('two-deep stack: the top layer is neither inert nor receded, the one below is both', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    openModal(store, 'b')
    await flushPromises()

    const top = surfaceFor('b')
    const below = surfaceFor('a')

    expect(top.dataset.receded).toBe('false')
    expect(top.hasAttribute('inert')).toBe(false)
    expect(below.dataset.receded).toBe('true')
    expect(below.hasAttribute('inert')).toBe(true)
  })

  test('three-deep stack: only the top is neither inert nor receded', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    openModal(store, 'b')
    await flushPromises()
    openModal(store, 'c')
    await flushPromises()

    expect(surfaceFor('c').dataset.receded).toBe('false')
    for (const id of ['a', 'b']) {
      expect(surfaceFor(id).dataset.receded).toBe('true')
      expect(surfaceFor(id).hasAttribute('inert')).toBe(true)
    }
  })

  test('a receded layer clears data-receded once it is top again', async () => {
    const store = useOverlayStore()
    openModal(store, 'a')
    await mountHost()
    openModal(store, 'b')
    await flushPromises()
    expect(surfaceFor('a').dataset.receded).toBe('true')

    store.remove('b')
    await flushPromises()

    expect(surfaceFor('a').dataset.receded).toBe('false')
  })

  test('a light layer above a modal neither recedes it nor renders as a stack entry', async () => {
    const store = useOverlayStore()
    openModal(store, 'modal')
    await mountHost()

    store.add(makeLayerInit('pop'))
    await flushPromises()

    expect(surfaceFor('modal').dataset.receded).toBe('false')
    expect(SlotProbe.every(null, { block: 'entry-content', from_body: true })).toHaveLength(1)
  })
})
