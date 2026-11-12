import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, shallowMount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick } from 'vue'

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

const TermCardStub = defineComponent({
  name: 'TermCard',
  inheritAttrs: false,
  props: ['term', 'sentence', 'target_lang', 'existing_decks', 'show_back'],
  emits: ['back', 'close', 'play-from-here'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'term-card-stub' }, [
        h('span', { 'data-testid': 'term-card-stub__term' }, props.term),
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
  props: ['open', 'anchor_rect', 'anchor_el'],
  emits: ['close'],
  setup(props, { slots, attrs }) {
    return () =>
      h('div', { ...attrs, 'data-open': String(props.open) }, props.open ? slots.default?.() : [])
  }
})

const SELECTION = {
  term: 'hello',
  sentence: 'hello world',
  rect: new DOMRect(0, 0, 10, 10),
  word_index: 0,
  word_end_index: 0
}

function mountSheet({ attachTo, ...props } = {}) {
  return shallowMount(TermSheet, {
    attachTo,
    props: {
      selection: SELECTION,
      open: true,
      targetLang: 'en',
      ...props
    },
    global: { stubs: { TermCard: TermCardStub, UiPopover: PopoverStub, teleport: false } }
  })
}

function sheetQuery(testid) {
  return document.querySelector(`[data-testid="${testid}"]`)
}

describe('TermSheet on mobile', () => {
  let frame
  let sheet

  beforeEach(async () => {
    useMatchMedia().value = true
    let report
    createLayoutContext({
      start: (on_measure) => {
        report = on_measure
      },
      stop: () => {}
    })
    frame = mount(OverlayFrame, { attachTo: document.body })
    report({ width: 400, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
    await nextTick()
  })

  afterEach(() => {
    sheet?.unmount()
    sheet = undefined
    frame.unmount()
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

  test('sits below the dialogs layer without its own z-index', async () => {
    await mountMobileSheet()

    expect(getComputedStyle(sheetQuery('term-sheet')).zIndex).toBe('auto')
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

  test('a pointerdown on the backdrop emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-sheet__backdrop').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a pointerdown on the sheet root emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-sheet').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card close button emits close', async () => {
    const wrapper = await mountMobileSheet()

    sheetQuery('term-card-stub__close').click()
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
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
    useMatchMedia().value = false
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

  test('an outside click on the popover emits close', async () => {
    const wrapper = mountSheet()

    wrapper.findComponent(PopoverStub).vm.$emit('close')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

describe('TermSheet inside a reader', () => {
  test("follows the reader's layout mode over the window's own breakpoint", () => {
    useMatchMedia().value = true
    const layout = computed(() =>
      readerLayout({ width: 1000, height: 800, screen: 'md', text_size: 'medium' })
    )
    const wrapper = shallowMount(TermSheet, {
      props: { selection: SELECTION, open: true, targetLang: 'en' },
      global: {
        provide: { [readerLayoutKey]: layout },
        stubs: { TermCard: TermCardStub, UiPopover: PopoverStub }
      }
    })

    expect(wrapper.findComponent(PopoverStub).exists()).toBe(true)
    expect(wrapper.find('[data-testid="term-sheet__backdrop"]').exists()).toBe(false)
  })
})
