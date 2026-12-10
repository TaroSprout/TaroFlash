import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

const { mockStartStudy } = vi.hoisted(() => ({ mockStartStudy: vi.fn() }))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockStartStudy
}))

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['disabled'],
  emits: ['press'],
  setup(props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'button',
        {
          ...attrs,
          disabled: props.disabled,
          onClick: () => emit('press')
        },
        slots.default?.()
      )
  }
})

import { DeckHeroStudyButton } from '@tests/support/views/deck/sections/deck-hero/study-button/study-button'

function mount(deck = {}) {
  return DeckHeroStudyButton.mount({
    shallow: true,
    props: { deck: { id: 1, title: 'd', card_count: 10, ...deck } },
    global: { stubs: { UiButton: UiButtonStub } }
  })
}

const studyBtn = (w) => w.study_button

describe('deck-hero/study-button', () => {
  beforeEach(() => {
    mockStartStudy.mockClear()
  })

  test('renders the study button', () => {
    const wrapper = mount()
    expect(studyBtn(wrapper).exists()).toBe(true)
  })

  test('clicking study button starts a study session for the deck', async () => {
    const wrapper = mount({ id: 7 })
    await studyBtn(wrapper).trigger('click')
    expect(mockStartStudy).toHaveBeenCalledWith('study-session', { deck_ids: [7] })
  })

  test('study button is enabled when the deck has cards', () => {
    const wrapper = mount()
    expect(studyBtn(wrapper).attributes('disabled')).toBeUndefined()
  })

  test('study button shows only the study label', () => {
    const wrapper = mount()
    expect(studyBtn(wrapper).text()).toBe('Study')
  })

  test.each([[0], [undefined]])('study button is disabled when card_count is %s', (card_count) => {
    const wrapper = mount({ card_count })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('study button is disabled when the deck is locked', () => {
    const wrapper = mount({ is_locked: true })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('study button is disabled when the disabled prop is set', () => {
    const wrapper = DeckHeroStudyButton.mount({
      shallow: true,
      props: { deck: { id: 1, card_count: 10 }, disabled: true },
      global: { stubs: { UiButton: UiButtonStub } }
    })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })
})
