import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { computed, defineComponent, h } from 'vue'

vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, to) => to?.onComplete?.()),
    to: vi.fn((_el, opts) => opts?.onComplete?.())
  }
}))

vi.mock('@/composables/ui/media-query', async () => {
  const { ref } = await import('vue')
  const is_mobile = ref(true)
  return { useMatchMedia: () => is_mobile }
})

import { useMatchMedia } from '@/composables/ui/media-query'
import TermSheet from '@/views/reader/term-popover/term-sheet.vue'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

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

function mountSheet(props = {}) {
  return shallowMount(TermSheet, {
    props: {
      selection: SELECTION,
      open: true,
      targetLang: 'en',
      ...props
    },
    global: { stubs: { TermCard: TermCardStub, UiPopover: PopoverStub } }
  })
}

describe('TermSheet on mobile', () => {
  beforeEach(() => {
    useMatchMedia().value = true
  })

  test("pads the card's bottom by 0.5rem on top of the safe-area inset, which is 0 on the web", () => {
    const wrapper = mountSheet()
    const card = wrapper.find('[data-testid="term-sheet__card"]').element
    document.body.append(card)

    expect(getComputedStyle(card).paddingBottom).toBe('8px')
    card.remove()
    wrapper.unmount()
  })

  test('renders the term card with the selection when open', () => {
    const wrapper = mountSheet()

    expect(wrapper.find('[data-testid="term-sheet"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="term-card-stub__term"]').text()).toBe('hello')
  })

  test('renders nothing when closed', () => {
    const wrapper = mountSheet({ open: false })

    expect(wrapper.find('[data-testid="term-sheet"]').exists()).toBe(false)
  })

  test('renders nothing when open but selection is null', () => {
    const wrapper = mountSheet({ selection: null })

    expect(wrapper.find('[data-testid="term-sheet"]').exists()).toBe(false)
  })

  test('a pointerdown on the backdrop emits close', async () => {
    const wrapper = mountSheet()

    await wrapper.find('[data-testid="term-sheet__backdrop"]').trigger('pointerdown')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the term card close button emits close', async () => {
    const wrapper = mountSheet()

    await wrapper.find('[data-testid="term-card-stub__close"]').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('forwards play-from-here from the term card', async () => {
    const wrapper = mountSheet()

    await wrapper.find('[data-testid="term-card-stub__play-from-here"]').trigger('click')

    expect(wrapper.emitted('play-from-here')).toHaveLength(1)
  })

  test('forwards existingDecks to the term card', () => {
    const wrapper = mountSheet({ existingDecks: [1, 2] })

    const stub = wrapper.findComponent(TermCardStub)
    expect(stub.props('existing_decks')).toEqual([1, 2])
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
