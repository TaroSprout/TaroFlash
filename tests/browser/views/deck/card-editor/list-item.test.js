import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, useAttrs } from 'vue'

// Stub UiButton to render its default slot so label text is inspectable,
// and forward attrs (including data-testid) for querying.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  setup(_p, { slots }) {
    const attrs = useAttrs()
    return () => h('button', attrs, slots.default?.())
  }
})

const mocks = vi.hoisted(() => ({
  prependCardMock: vi.fn(),
  appendCardMock: vi.fn(),
  onDeleteCardsMock: vi.fn(),
  onMoveCardsMock: vi.fn(),
  onSelectCardMock: vi.fn(),
  isCardSelectedMock: vi.fn()
}))

import { ListItem } from '@tests/support/views/deck/sections/card-editor/list-item/list-item'
import { overridable } from '@tests/helpers/overridable'
import { cardEditorKey } from '@/views/deck/composables/list-controller'

const makeCard = overridable({ id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', rank: 1000 })

function makeProvide({ is_selecting = ref(false) } = {}) {
  return {
    [cardEditorKey]: {
      // appendCard/prependCard are injected from the root controller surface
      // (card-list-controller.ts exposes them directly, not nested under list)
      appendCard: mocks.appendCardMock,
      prependCard: mocks.prependCardMock,
      selection: {
        is_selecting,
        isCardSelected: mocks.isCardSelectedMock
      },
      actions: {
        onDeleteCards: mocks.onDeleteCardsMock,
        onMoveCards: mocks.onMoveCardsMock,
        onSelectCard: mocks.onSelectCardMock
      }
    }
  }
}

function mount({ card, index = 0, is_selecting, dragging } = {}) {
  return ListItem.mount({
    shallow: true,
    props: { card: makeCard(card), index, dragging },
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: makeProvide({ is_selecting })
    }
  })
}

beforeEach(() => {
  mocks.prependCardMock.mockReset()
  mocks.appendCardMock.mockReset()
  mocks.onDeleteCardsMock.mockReset()
  mocks.onMoveCardsMock.mockReset()
  mocks.onSelectCardMock.mockReset()
  mocks.isCardSelectedMock.mockReset()
  mocks.isCardSelectedMock.mockReturnValue(false)
})

describe('ListItem', () => {
  // ── Add-card buttons — label text ────────────────────────────────────────

  test('add-above button carries the localized "Add Card" label text', () => {
    const wrapper = mount()
    const btn = wrapper.add_above
    expect(btn.exists()).toBe(true)
    expect(btn.text()).toContain('Add Card')
  })

  test('add-below button carries the localized "Add Card" label text', () => {
    const wrapper = mount()
    const btn = wrapper.add_below
    expect(btn.exists()).toBe(true)
    expect(btn.text()).toContain('Add Card')
  })

  // ── Add-card buttons — click wiring ──────────────────────────────────────

  test('clicking add-above calls prependCard with the card id', async () => {
    const wrapper = mount({ card: { id: 7 } })
    await wrapper.add_above.trigger('click')
    expect(mocks.prependCardMock).toHaveBeenCalledWith(7)
  })

  test('clicking add-below calls appendCard with the card id', async () => {
    const wrapper = mount({ card: { id: 7 } })
    await wrapper.add_below.trigger('click')
    expect(mocks.appendCardMock).toHaveBeenCalledWith(7)
  })

  // ── Add-card buttons — hidden in selection mode ───────────────────────────

  test('add-above and add-below buttons are hidden when is_selecting is true', () => {
    const wrapper = mount({ is_selecting: ref(true) })
    expect(wrapper.add_above.exists()).toBe(false)
    expect(wrapper.add_below.exists()).toBe(false)
  })

  // ── Rendering ─────────────────────────────────────────────────────────────

  test('renders the card-list-item root with the correct data-id', () => {
    const wrapper = mount({ card: { id: 42 } })
    expect(wrapper.root.attributes('data-id')).toBe('42')
  })

  test('renders the index number in the reorder pill', () => {
    const wrapper = mount({ index: 3 })
    expect(wrapper.reorder.text()).toContain('4')
  })

  // ── ItemOptions wiring ────────────────────────────────────────────────────

  test('forwards the options move event to onMoveCards with the card id', () => {
    const wrapper = mount({ card: { id: 9 } })
    wrapper.options.vm.$emit('move')
    expect(mocks.onMoveCardsMock).toHaveBeenCalledWith(9)
  })

  test('forwards the options delete event to onDeleteCards with the card id', () => {
    const wrapper = mount({ card: { id: 9 } })
    wrapper.options.vm.$emit('delete')
    expect(mocks.onDeleteCardsMock).toHaveBeenCalledWith(9)
  })

  test('hides ItemOptions in selection mode and shows the radio instead', () => {
    const wrapper = mount({ is_selecting: ref(true) })
    expect(wrapper.options.exists()).toBe(false)
  })

  // ── Drag handle — data-dragging attribute and reorderPointerdown emit ────────

  // data-dragging reflects the dragging prop on the row root
  test('data-dragging is "true" when dragging prop is true', () => {
    const wrapper = mount({ dragging: true })
    expect(wrapper.root.attributes('data-dragging')).toBe('true')
  })

  test('data-dragging is "false" when dragging prop is false (default)', () => {
    const wrapper = mount({ dragging: false })
    expect(wrapper.root.attributes('data-dragging')).toBe('false')
  })

  test('data-dragging is "false" when dragging prop is not set', () => {
    const wrapper = mount()
    expect(wrapper.root.attributes('data-dragging')).toBe('false')
  })

  test('reorder handle pointerdown emits reorderPointerdown with the event', async () => {
    const wrapper = mount({ card: { id: 5 } })
    const event = new PointerEvent('pointerdown', { button: 0, bubbles: true })
    wrapper.reorder.element.dispatchEvent(event)
    await nextTick()
    const emitted = wrapper.emitted('reorderPointerdown')
    expect(emitted).toBeTruthy()
    expect(emitted[0][0]).toBe(event)
  })

  // ── onClick — selection mode vs normal mode ───────────────────────────────

  test('mousedown in selection mode calls onSelectCard with the card id', async () => {
    const wrapper = mount({ card: { id: 5 }, is_selecting: ref(true) })
    await wrapper.root.trigger('mousedown')
    expect(mocks.onSelectCardMock).toHaveBeenCalledWith(5)
  })

  test('radio reflects isCardSelected result for the card', () => {
    mocks.isCardSelectedMock.mockReturnValue(true)
    const wrapper = mount({ card: { id: 3 }, is_selecting: ref(true) })
    const radio = wrapper.radio
    expect(radio.props('checked')).toBe(true)
  })

  // ── onClick — normal mode branches ───────────────────────────────────────

  // Dispatching mousedown on the reorder button exercises the 'button' branch of onClick:
  // onClick detects e.target.closest('button'), calls preventDefault, and returns early.
  test('mousedown on a button child calls preventDefault and does not propagate to onSelectCard', async () => {
    const wrapper = mount()
    const btn = wrapper.reorder
    const event = new MouseEvent('mousedown', { bubbles: true })
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
    btn.element.dispatchEvent(event)
    expect(preventDefaultSpy).toHaveBeenCalled()
    expect(mocks.onSelectCardMock).not.toHaveBeenCalled()
  })
})
