import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { PHONE, WIDE, resetViewport, setViewport } from '@tests/helpers/viewport'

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

vi.mock('@/utils/animations/popover', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    popoverFade: vi.fn(() => completingAnimation()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

import TermSheet from '@/views/reader/term-popover/term-sheet.vue'
import { useOverlayGuards } from '@/overlay/behaviors/guards'
import { useLayerFocus } from '@/overlay/behaviors/focus'
import { useLightDismiss } from '@/overlay/behaviors/light-dismiss'
import UiPopover from '@/components/ui-kit/popover.vue'
import { useOverlay } from '@/overlay/open'
import { useOverlayStore } from '@/overlay/stack'
import { slotStub } from '@tests/helpers/slot-stub'

const BehaviorHost = defineComponent({
  name: 'BehaviorHost',
  setup() {
    useOverlayGuards()
    useLayerFocus()
    useLightDismiss()
    return () => null
  }
})

const ModalStub = defineComponent({
  name: 'ModalStub',
  setup: () => slotStub('modal-stub')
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

const SELECTION = {
  term: 'hello',
  sentence: 'hello world',
  rect: new DOMRect(300, 300, 10, 10),
  word_index: 0,
  word_end_index: 0
}

let pinia
let sheets = []
let helpers = []
let buttons = []

function setPhone(value) {
  setViewport(value ? PHONE : WIDE)
}

function mountSheet(props = {}) {
  const wrapper = mount(TermSheet, {
    attachTo: document.body,
    props: { selection: SELECTION, open: true, targetLang: 'en', ...props },
    global: { plugins: [pinia], stubs: { TermCard: TermCardStub } }
  })
  sheets.push(wrapper)
  return wrapper
}

function mountBehaviors() {
  const host = mount(BehaviorHost, { global: { plugins: [pinia] } })
  helpers.push(host)
  return host
}

function makeButton() {
  const el = document.createElement('button')
  buttons.push(el)
  el.style.width = '20px'
  el.style.height = '20px'
  document.body.appendChild(el)
  return el
}

function tap(target) {
  const init = { bubbles: true, cancelable: true, composed: true }
  target.dispatchEvent(new PointerEvent('pointerdown', init))
  target.dispatchEvent(new MouseEvent('mousedown', init))
  target.dispatchEvent(new PointerEvent('pointerup', init))
  target.dispatchEvent(new MouseEvent('mouseup', init))
  target.dispatchEvent(new MouseEvent('click', init))
}

function pressEsc() {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

function sheetQuery(testid) {
  return document.querySelector(`[data-testid="${testid}"]`)
}

beforeEach(() => {
  resetViewport()
  pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  mountOverlayLayers()
})

afterEach(() => {
  sheets.splice(0).forEach((sheet) => sheet.unmount())
  helpers.splice(0).forEach((host) => host.unmount())
  removeOverlayLayers()
  buttons.splice(0).forEach((el) => el.remove())
})

describe('TermSheet on mobile', () => {
  beforeEach(() => {
    setPhone(true)
  })

  test("pads the card's bottom by 0.5rem on top of the safe-area inset, which is 0 on the web", async () => {
    mountSheet()
    await flushPromises()

    expect(getComputedStyle(sheetQuery('term-sheet__card')).paddingBottom).toBe('8px')
  })

  test('renders inside the stack layer of the overlay frame', async () => {
    mountSheet()
    await flushPromises()

    const stack = document.querySelector('[data-testid="overlay-layer-stack"]')
    expect(stack.contains(sheetQuery('term-sheet__card'))).toBe(true)
  })

  test('does not render in the wrapper tree', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    expect(wrapper.find('[data-testid="term-sheet__card"]').exists()).toBe(false)
  })

  test('the card catches pointer events inside the click-through layer', async () => {
    mountSheet()
    await flushPromises()

    expect(getComputedStyle(sheetQuery('term-sheet__card')).pointerEvents).toBe('auto')
  })

  test('renders the term card with the selection when open', async () => {
    mountSheet()
    await flushPromises()

    expect(sheetQuery('term-card-stub__term').textContent).toBe('hello')
  })

  test('shows the term card with its back control', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    expect(wrapper.findComponent(TermCardStub).props('show_back')).not.toBeUndefined()
  })

  test('renders nothing when closed', async () => {
    mountSheet({ open: false })
    await flushPromises()

    expect(sheetQuery('term-sheet__card')).toBeNull()
    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('renders nothing when open but selection is null', async () => {
    mountSheet({ selection: null })
    await flushPromises()

    expect(sheetQuery('term-sheet__card')).toBeNull()
    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('opens one light layer that passes the sheet point', async () => {
    mountSheet()
    await flushPromises()

    const [layer] = useOverlayStore(pinia).layers
    expect(useOverlayStore(pinia).layers).toHaveLength(1)
    expect(layer.weight).toBe('light')
    expect(layer.placement.sheet_below).toBe('208')
  })

  test('an outside press closes the sheet through the stack and emits close', async () => {
    mountBehaviors()
    const outside = makeButton()
    const wrapper = mountSheet()
    await flushPromises()

    tap(outside)
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card back button emits close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    sheetQuery('term-card-stub__back').click()
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card close button emits close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    sheetQuery('term-card-stub__close').click()
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('esc closes the sheet through the stack and emits close', async () => {
    mountBehaviors()
    const wrapper = mountSheet()
    await flushPromises()

    pressEsc()
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a modal opening while the sheet is open closes the sheet and emits close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    useOverlay().open(ModalStub)
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useOverlayStore(pinia).layers.map((layer) => layer.weight)).toEqual(['modal'])
  })

  test('a layout switch to desktop while open keeps the term open on one layer without emitting close', async () => {
    const wrapper = mountSheet()
    await flushPromises()
    const [before] = useOverlayStore(pinia).layers

    setPhone(false)
    await flushPromises()

    expect(useOverlayStore(pinia).layers.map((layer) => layer.id)).toEqual([before.id])
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.findComponent(UiPopover).exists()).toBe(true)
    expect(sheetQuery('term-card-stub__term').textContent).toBe('hello')
  })

  test('changing the selection while open keeps the layer open and does not emit close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    await wrapper.setProps({ selection: { ...SELECTION, term: 'world' } })
    await flushPromises()

    expect(sheetQuery('term-card-stub__term').textContent).toBe('world')
    expect(useOverlayStore(pinia).layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  test('selecting again after the selection was cleared reopens the layer without emitting close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    await wrapper.setProps({ selection: null })
    await flushPromises()
    expect(useOverlayStore(pinia).layers).toHaveLength(0)
    await wrapper.setProps({ selection: { ...SELECTION, term: 'world' } })
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  test('focus returns to the anchor when the sheet closes', async () => {
    mountBehaviors()
    const anchor = makeButton()
    const wrapper = mountSheet({ anchorEl: anchor })
    await flushPromises()
    sheetQuery('term-card-stub__close').focus()

    pressEsc()
    await flushPromises()
    await wrapper.setProps({ open: false })
    await flushPromises()

    expect(document.activeElement).toBe(anchor)
  })

  test('forwards play-from-here from the term card', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    sheetQuery('term-card-stub__play-from-here').click()
    await nextTick()

    expect(wrapper.emitted('play-from-here')).toHaveLength(1)
  })
})

describe('TermSheet on desktop', () => {
  beforeEach(() => {
    setPhone(false)
  })

  test('anchors a popover to the selected word, to the right with fallbacks', async () => {
    const anchor = document.createElement('div')
    mountSheet({ anchorEl: anchor })
    await flushPromises()

    const [layer] = useOverlayStore(pinia).layers
    expect(layer.placement.base.anchor()).toBe(SELECTION.rect)
    expect(layer.placement.base.side).toBe('right-start')
    expect(layer.placement.base.fallback_placements).toEqual(['left-start', 'bottom', 'top'])
    expect(layer.placement.base.fit_viewport).toBe(true)
    expect(layer.opener()).toBe(anchor)
  })

  test('renders the popover with the term card in its compact layout', async () => {
    mountSheet()
    await flushPromises()

    expect(sheetQuery('term-sheet')).not.toBeNull()
    expect(sheetQuery('term-sheet__card')).not.toBeNull()
    expect(sheetQuery('term-card-stub__term').textContent).toBe('hello')
  })

  test('the term card is shown without its back control', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    expect(wrapper.findComponent(TermCardStub).props('show_back')).toBeFalsy()
  })

  test('registers no layer when there is no selection', async () => {
    mountSheet({ selection: null })
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('an outside press closes the popover through the stack and emits close', async () => {
    mountBehaviors()
    const outside = makeButton()
    const wrapper = mountSheet()
    await flushPromises()
    expect(useOverlayStore(pinia).layers).toHaveLength(1)

    tap(outside)
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a press inside the reading surface passes through and leaves the popover open', async () => {
    mountBehaviors()
    const surface = document.createElement('div')
    const word = document.createElement('span')
    surface.appendChild(word)
    document.body.appendChild(surface)
    const wrapper = mountSheet({ anchorEl: surface })
    await flushPromises()

    tap(word)
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
    surface.remove()
  })

  test('esc closes the word sheet and emits close', async () => {
    mountBehaviors()
    const wrapper = mountSheet()
    await flushPromises()

    pressEsc()
    await flushPromises()

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a modal opening closes the word sheet and emits close', async () => {
    const wrapper = mountSheet()
    await flushPromises()

    useOverlay().open(ModalStub)
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useOverlayStore(pinia).layers.map((layer) => layer.weight)).toEqual(['modal'])
  })

  test('a switch to the phone layout with a word open emits no close and keeps the layer', async () => {
    const wrapper = mountSheet()
    await flushPromises()
    const [before] = useOverlayStore(pinia).layers

    setPhone(true)
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useOverlayStore(pinia).layers.map((layer) => layer.id)).toEqual([before.id])
    expect(sheetQuery('term-sheet')).toBeNull()
    expect(sheetQuery('term-sheet__card')).not.toBeNull()
  })

  test('forwards existingDecks to the term card', async () => {
    const wrapper = mountSheet({ existingDecks: [1, 2] })
    await flushPromises()

    expect(wrapper.findComponent(TermCardStub).props('existing_decks')).toEqual([1, 2])
  })
})

describe('TermSheet focus across a layout switch', () => {
  let anchor

  beforeEach(async () => {
    setPhone(false)
    mountBehaviors()
    anchor = makeButton()
    mountSheet({ anchorEl: anchor })
    await flushPromises()
  })

  test('focus is inside the popover surface on desktop', () => {
    const [layer] = useOverlayStore(pinia).layers

    expect(layer.surface.contains(document.activeElement)).toBe(true)
  })

  test('focus stays inside the surface after a switch to the phone layout', async () => {
    setPhone(true)
    await flushPromises()

    const [layer] = useOverlayStore(pinia).layers
    expect(layer.surface.contains(document.activeElement)).toBe(true)
  })

  test('focus returns to the anchor when the desktop word sheet closes', async () => {
    pressEsc()
    await flushPromises()

    expect(document.activeElement).toBe(anchor)
  })

  test('focus returns to the anchor when the phone sheet closes after a switch', async () => {
    setPhone(true)
    await flushPromises()

    pressEsc()
    await flushPromises()

    expect(document.activeElement).toBe(anchor)
  })
})
