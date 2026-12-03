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
    props: { deck: { id: 1, title: 'd', card_count: 10, due_count: 3, ...deck } },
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

  test('renders the deck due_count inside the study button', () => {
    const wrapper = mount({ due_count: 12 })
    expect(studyBtn(wrapper).text()).toContain('12')
  })

  test('study button is enabled when due_count is 0 but the deck has cards', () => {
    const wrapper = mount({ due_count: 0 })
    expect(studyBtn(wrapper).attributes('disabled')).toBeUndefined()
  })

  test('study button is enabled when due_count is undefined but the deck has cards', () => {
    const wrapper = mount({ due_count: undefined })
    expect(studyBtn(wrapper).attributes('disabled')).toBeUndefined()
  })

  test.each([[0], [undefined]])(
    'study button shows only the study label, with no count, when due_count is %s',
    (due_count) => {
      const wrapper = mount({ due_count })
      expect(studyBtn(wrapper).text()).toBe('Study')
    }
  )

  test('clicking the study button at 0 due starts the session', async () => {
    const wrapper = mount({ id: 4, due_count: 0 })
    await studyBtn(wrapper).trigger('click')
    expect(mockStartStudy).toHaveBeenCalledWith('study-session', { deck_ids: [4] })
  })

  test.each([[0], [undefined]])('study button is disabled when card_count is %s', (card_count) => {
    const wrapper = mount({ card_count, due_count: 0 })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('study button is disabled when the deck is locked', () => {
    const wrapper = mount({ is_locked: true, due_count: 0 })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('study button is disabled when the disabled prop is set', () => {
    const wrapper = DeckHeroStudyButton.mount({
      shallow: true,
      props: { deck: { id: 1, card_count: 10, due_count: 3 }, disabled: true },
      global: { stubs: { UiButton: UiButtonStub } }
    })
    expect(studyBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('study button is enabled when due_count is greater than 0', () => {
    const wrapper = mount({ due_count: 5 })
    expect(studyBtn(wrapper).attributes('disabled')).toBeUndefined()
  })

  test('study button shows due count when due_count > 0', () => {
    const wrapper = mount({ due_count: 7 })
    expect(studyBtn(wrapper).text()).toContain('7')
  })

  test('clicking the enabled study button starts the session', async () => {
    const wrapper = mount({ id: 3, due_count: 5 })
    await studyBtn(wrapper).trigger('click')
    expect(mockStartStudy).toHaveBeenCalledWith('study-session', { deck_ids: [3] })
  })
})
