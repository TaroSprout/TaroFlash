import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, shallowMount, flushPromises } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, to) => to?.onComplete?.()),
    to: vi.fn((_el, opts) => opts?.onComplete?.())
  }
}))

vi.mock('@/composables/ui/media-query', async () => {
  const { ref } = await import('vue')
  const is_mobile = ref(true)
  return { useMatchMedia: () => is_mobile, useMediaQuery: () => ({ value: false }) }
})

import { useMatchMedia } from '@/composables/ui/media-query'
import TermSheet from '@/views/reader/term-popover/term-sheet.vue'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'
import { createLayoutContext } from '@/layout-context/context'
import OverlayFrame from '@/layout-context/overlay-frame.vue'
import { useOverlayGuards } from '@/components/overlay/use-overlay-guards'
import { useLayerFocus } from '@/components/overlay/use-layer-focus'
import { useLightDismiss } from '@/components/overlay/use-light-dismiss'
import UiPopover from '@/components/ui-kit/popover.vue'
import { useOverlay } from '@/composables/overlay/use-overlay'
import { useOverlayStore } from '@/stores/overlay-stack'

const LayerHost = defineComponent({
  name: 'LayerHost',
  setup() {
    const store = useOverlayStore()
    useOverlayGuards(
      (layer, reason) => void store.requestClose(layer.id, reason),
      () => undefined
    )
    useLayerFocus()
    return () => null
  }
})

const ModalStub = defineComponent({
  name: 'ModalStub',
  setup() {
    return () => h('div', { 'data-testid': 'modal-stub' })
  }
})

const TermCardStub = defineComponent({
  name: 'TermCard',
  inheritAttrs: false,
  props: ['term', 'sentence', 'target_lang', 'existing_decks', 'show_back'],
  emits: ['back', 'close', 'play-from-here'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'term-card-stub' }, [
        h('span', { 'data-testid': 'term-card-stub__term' }, props.term),
        h('button', { 'data-testid': 'term-card-stub__back', onClick: () => emit('back') }),
        h('button', { 'data-testid': 'term-card-stub__close', onClick: () => emit('close') }),
        h('button', {
          'data-testid': 'term-card-stub__play-from-here',
          onClick: () => emit('play-from-here')
        })
      ])
  }
})

const PopoverStub = defineComponent({
  name: 'UiPopover',
  inheritAttrs: false,
  props: ['open', 'anchor_rect', 'anchor_el', 'own_layer'],
  emits: ['close'],
  setup(props, { slots, attrs, expose }) {
    const panel = ref(null)
    expose({ panel })
    return () =>
      h(
        'div',
        { ...attrs, ref: panel, 'data-open': String(props.open) },
        props.open ? slots.default?.() : []
      )
  }
})

const DesktopHost = defineComponent({
  name: 'DesktopHost',
  setup() {
    useLightDismiss()
    return () => null
  }
})

const SELECTION = {
  term: 'hello',
  sentence: 'hello world',
  rect: new DOMRect(0, 0, 10, 10),
  word_index: 0,
  word_end_index: 0
}

let pinia

const sheets = []

afterEach(() => {
  sheets.splice(0).forEach((sheet) => sheet.unmount())
})

function mountSheet({ attachTo, ...props } = {}) {
  const wrapper = shallowMount(TermSheet, {
    attachTo,
    props: {
      selection: SELECTION,
      open: true,
      targetLang: 'en',
      ...props
    },
    global: {
      plugins: [pinia],
      stubs: { TermCard: TermCardStub, UiPopover: PopoverStub, teleport: false }
    }
  })
  sheets.push(wrapper)
  return wrapper
}

function tap(target) {
  const init = { bubbles: true, cancelable: true, composed: true }
  target.dispatchEvent(new PointerEvent('pointerdown', init))
  target.dispatchEvent(new MouseEvent('mousedown', init))
  target.dispatchEvent(new PointerEvent('pointerup', init))
  target.dispatchEvent(new MouseEvent('mouseup', init))
  target.dispatchEvent(new MouseEvent('click', init))
}

function sheetQuery(testid) {
  return document.querySelector(`[data-testid="${testid}"]`)
}

describe('TermSheet on mobile', () => {
  let frame
  let host
  let sheet

  beforeEach(async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    useMatchMedia().value = true
    let report
    createLayoutContext({
      start: (on_measure) => {
        report = on_measure
      },
      stop: () => {}
    })
    host = mount(LayerHost, { global: { plugins: [pinia] } })
    frame = mount(OverlayFrame, { attachTo: document.body, global: { plugins: [pinia] } })
    report({ width: 400, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
    await nextTick()
  })

  afterEach(() => {
    sheet?.unmount()
    sheet = undefined
    frame.unmount()
    host.unmount()
  })

  async function mountMobileSheet(props = {}) {
    sheet = mountSheet({ attachTo: document.body, ...props })
    await nextTick()
    return sheet
  }

  test("pads the card's bottom by 0.5rem on top of the safe-area inset, which is 0 on the web", async () => {
    await mountMobileSheet()

    expect(getComputedStyle(sheetQuery('term-sheet__card')).paddingBottom).toBe('8px')
  })

  test('renders inside the popovers layer of the overlay frame', async () => {
    await mountMobileSheet()

    const popovers = frame.find('[data-testid="overlay-frame__layer-popovers"]').element
    expect(popovers.contains(sheetQuery('term-sheet'))).toBe(true)
  })

  test('does not render in the wrapper tree', async () => {
    const wrapper = await mountMobileSheet()

    expect(wrapper.find('[data-testid="term-sheet"]').exists()).toBe(false)
  })

  test('catches pointer events inside the click-through layer', async () => {
    await mountMobileSheet()

    expect(getComputedStyle(sheetQuery('term-sheet')).pointerEvents).toBe('auto')
  })

  test('renders the term card with the selection when open', async () => {
    await mountMobileSheet()

    expect(sheetQuery('term-card-stub__term').textContent).toBe('hello')
  })

  test('renders nothing when closed', async () => {
    await mountMobileSheet({ open: false })

    expect(sheetQuery('term-sheet')).toBeNull()
  })

  test('renders nothing when open but selection is null', async () => {
    await mountMobileSheet({ selection: null })

    expect(sheetQuery('term-sheet')).toBeNull()
  })

  test('a pointerdown on the backdrop closes the sheet through the stack and emits close', async () => {
    const wrapper = await mountMobileSheet()
    expect(useOverlayStore().layers).toHaveLength(1)

    sheetQuery('term-sheet__backdrop').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a pointerdown on the sheet root closes the sheet through the stack and emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-sheet').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card back button closes the sheet through the stack and emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-card-stub__back').click()
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card close button closes the sheet through the stack and emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-card-stub__close').click()
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('esc closes the sheet through the stack and emits close', async () => {
    const wrapper = await mountMobileSheet()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a modal opening while the sheet is open closes the sheet and emits close', async () => {
    const wrapper = await mountMobileSheet()

    useOverlay().open(ModalStub)
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useOverlayStore().layers.map((layer) => layer.kind)).toEqual(['modal'])
  })

  test('a layout switch to desktop while open keeps the term open on one layer without emitting close', async () => {
    const wrapper = await mountMobileSheet()

    useMatchMedia().value = false
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.findComponent(PopoverStub).props('open')).toBe(true)
    expect(sheetQuery('term-card-stub__term').textContent).toBe('hello')
  })

  test('changing the selection while open keeps the layer open and does not emit close', async () => {
    const wrapper = await mountMobileSheet()

    await wrapper.setProps({ selection: { ...SELECTION, term: 'world' } })
    await flushPromises()

    expect(sheetQuery('term-card-stub__term').textContent).toBe('world')
    expect(useOverlayStore().layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  test('selecting again after the selection was cleared reopens the layer without emitting close', async () => {
    const wrapper = await mountMobileSheet()

    await wrapper.setProps({ selection: null })
    await flushPromises()
    await wrapper.setProps({ selection: { ...SELECTION, term: 'world' } })
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  test('focus returns to the anchor when the sheet closes', async () => {
    const anchor = document.createElement('button')
    anchor.style.width = '20px'
    anchor.style.height = '20px'
    document.body.appendChild(anchor)
    const wrapper = await mountMobileSheet({ anchorEl: anchor })
    sheetQuery('term-card-stub__close').focus()

    sheetQuery('term-card-stub__close').click()
    await flushPromises()
    await wrapper.setProps({ open: false })
    await flushPromises()

    const focused = document.activeElement
    anchor.remove()
    expect(focused).toBe(anchor)
  })

  test('forwards play-from-here from the term card', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-card-stub__play-from-here').click()
    await nextTick()

    expect(wrapper.emitted('play-from-here')).toHaveLength(1)
  })

  test('forwards existingDecks to the term card', async () => {
    const wrapper = await mountMobileSheet({ existingDecks: [1, 2] })

    expect(wrapper.findComponent(TermCardStub).props('existing_decks')).toEqual([1, 2])
  })
})

describe('TermSheet on desktop', () => {
  beforeEach(() => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    mountOverlayLayers()
    useMatchMedia().value = false
  })

  afterEach(() => {
    removeOverlayLayers()
  })

  test('anchors a popover to the selected word', () => {
    const anchor = document.createElement('div')
    const wrapper = mountSheet({ anchorEl: anchor })

    const popover = wrapper.findComponent(PopoverStub)
    expect(popover.props('open')).toBe(true)
    expect(popover.props('anchor_rect')).toBe(SELECTION.rect)
    expect(popover.props('anchor_el')).toBe(anchor)
    expect(wrapper.find('[data-testid="term-sheet__backdrop"]').exists()).toBe(false)
  })

  test('shows the term card in its compact layout', () => {
    const wrapper = mountSheet()

    expect(wrapper.findComponent(TermCardStub).props('show_back')).toBeFalsy()
  })

  test('closes the popover when there is no selection', () => {
    const wrapper = mountSheet({ selection: null })

    expect(wrapper.findComponent(PopoverStub).props('open')).toBe(false)
  })

  test('an outside press closes the popover through the stack and emits close', async () => {
    const host = mount(DesktopHost, { global: { plugins: [pinia] } })
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const wrapper = mountSheet({ attachTo: document.body })
    await flushPromises()
    expect(useOverlayStore().layers).toHaveLength(1)

    tap(outside)
    await flushPromises()

    outside.remove()
    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
    host.unmount()
  })

  test('the popover registers no layer of its own', async () => {
    const wrapper = mountSheet({ attachTo: document.body })
    await flushPromises()

    expect(wrapper.findComponent(PopoverStub).props('own_layer')).toBe(false)
    expect(useOverlayStore().layers).toHaveLength(1)
    wrapper.unmount()
  })

  test('a switch to the phone layout with a word open emits no close and opens the phone sheet layer', async () => {
    const wrapper = mount(TermSheet, {
      attachTo: document.body,
      props: { selection: SELECTION, open: true, targetLang: 'en' },
      global: { plugins: [pinia], stubs: { TermCard: TermCardStub } }
    })
    await flushPromises()
    expect(useOverlayStore().layers).toHaveLength(1)

    useMatchMedia().value = true
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useOverlayStore().layers).toHaveLength(1)
    expect(sheetQuery('term-sheet__card')).not.toBeNull()
    wrapper.unmount()
  })
})

describe('TermSheet word sheet on desktop through the overlay stack', () => {
  let host
  let dismiss
  let wrapper

  beforeEach(async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    mountOverlayLayers()
    useMatchMedia().value = false
    host = mount(LayerHost, { global: { plugins: [pinia] } })
    dismiss = mount(DesktopHost, { global: { plugins: [pinia] } })
    wrapper = mountSheet({ attachTo: document.body })
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
    dismiss.unmount()
    host.unmount()
    removeOverlayLayers()
  })

  test('opens on one layer', () => {
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('esc closes the word sheet and emits close', async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('an outside press closes the word sheet and emits close', async () => {
    tap(document.body)
    await flushPromises()

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a modal opening closes the word sheet and emits close', async () => {
    useOverlay().open(ModalStub)
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useOverlayStore().layers.map((layer) => layer.kind)).toEqual(['modal'])
  })
})

describe('TermSheet focus across a layout switch', () => {
  let host
  let anchor
  let wrapper

  beforeEach(async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    mountOverlayLayers()
    useMatchMedia().value = false
    host = mount(LayerHost, { global: { plugins: [pinia] } })
    anchor = document.createElement('button')
    anchor.style.width = '20px'
    anchor.style.height = '20px'
    document.body.appendChild(anchor)
    wrapper = mount(TermSheet, {
      attachTo: document.body,
      props: { selection: SELECTION, open: true, targetLang: 'en', anchorEl: anchor },
      global: { plugins: [pinia], stubs: { TermCard: TermCardStub } }
    })
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
    anchor.remove()
    host.unmount()
    removeOverlayLayers()
  })

  test('focus is inside the popover panel on desktop', () => {
    expect(wrapper.findComponent(UiPopover).exists()).toBe(true)
    expect(useOverlayStore().layers[0].surface().contains(document.activeElement)).toBe(true)
  })

  test('focus moves into the phone sheet card after a switch to the phone layout', async () => {
    useMatchMedia().value = true
    await flushPromises()

    const layer_surface = useOverlayStore().layers[0].surface()
    expect(layer_surface.querySelector('[data-testid="term-card-stub__back"]')).not.toBeNull()
    expect(layer_surface.contains(document.activeElement)).toBe(true)
  })

  test('focus moves back into the popover panel after a switch back to desktop', async () => {
    useMatchMedia().value = true
    await flushPromises()

    useMatchMedia().value = false
    await flushPromises()

    expect(sheetQuery('term-sheet__backdrop')).toBeNull()
    expect(useOverlayStore().layers[0].surface().contains(document.activeElement)).toBe(true)
  })

  test('focus returns to the anchor when the desktop word sheet closes', async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(document.activeElement).toBe(anchor)
  })

  test('focus returns to the anchor when the phone sheet closes after a switch', async () => {
    useMatchMedia().value = true
    await flushPromises()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(document.activeElement).toBe(anchor)
  })
})

describe('TermSheet inside a reader', () => {
  beforeEach(() => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    mountOverlayLayers()
  })

  afterEach(() => {
    removeOverlayLayers()
  })

  test("follows the reader's layout mode over the window's own breakpoint", () => {
    useMatchMedia().value = true
    const layout = computed(() =>
      readerLayout({ width: 1000, height: 800, screen: 'md', text_size: 'medium' })
    )
    const wrapper = shallowMount(TermSheet, {
      props: { selection: SELECTION, open: true, targetLang: 'en' },
      global: {
        plugins: [pinia],
        provide: { [readerLayoutKey]: layout },
        stubs: { TermCard: TermCardStub, UiPopover: PopoverStub }
      }
    })

    expect(wrapper.findComponent(PopoverStub).exists()).toBe(true)
    expect(wrapper.find('[data-testid="term-sheet__backdrop"]').exists()).toBe(false)
  })
})
