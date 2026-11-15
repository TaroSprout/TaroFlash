import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref, useAttrs } from 'vue'

const { mockEmitSfx, mockEmitHoverSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitHoverSfx: vi.fn()
}))
const { mockUseMatchMedia } = vi.hoisted(() => ({ mockUseMatchMedia: vi.fn() }))
const { pressHoldArmMock, pressHoldCancelMock } = vi.hoisted(() => ({
  pressHoldArmMock: vi.fn(),
  pressHoldCancelMock: vi.fn()
}))

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: mockEmitHoverSfx }))
vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: mockUseMatchMedia
}))
vi.mock('@/composables/ui/press-hold', () => ({
  usePressHold: () => ({ arm: pressHoldArmMock, cancel: pressHoldCancelMock })
}))

const CardStub = defineComponent({
  name: 'Card',
  inheritAttrs: false,
  props: ['side', 'size'],
  setup(props, { slots }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          'data-testid': 'card-stub',
          'data-side': props.side,
          'data-size': props.size,
          'data-card-class': attrs.class,
          'data-card-scale': attrs.style?.['--card-scale'],
          onClick: attrs.onClick,
          onMousedown: attrs.onMousedown
        },
        slots.default?.()
      )
  }
})

const UiRadioStub = defineComponent({
  name: 'UiRadio',
  props: ['checked', 'active'],
  setup(props) {
    return () =>
      h('button', {
        'data-testid': 'ui-radio-stub',
        'data-checked': String(props.checked),
        'data-active': String(!!props.active)
      })
  }
})

const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  props: ['options', 'triggerOnly', 'triggerIcon'],
  emits: ['select'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'grid-item-menu-stub' }, [
        h('button', {
          'data-testid': 'grid-item-menu-stub__select',
          onClick: () =>
            emit(
              'select',
              (props.options ?? []).find((o) => o.value === 'select') ?? { value: 'select' }
            )
        }),
        h('button', {
          'data-testid': 'grid-item-menu-stub__move',
          onClick: () =>
            emit(
              'select',
              (props.options ?? []).find((o) => o.value === 'move') ?? { value: 'move' }
            )
        }),
        h('button', {
          'data-testid': 'grid-item-menu-stub__delete',
          onClick: () =>
            emit(
              'select',
              (props.options ?? []).find((o) => o.value === 'delete') ?? { value: 'delete' }
            )
        }),
        h('button', {
          'data-testid': 'grid-item-menu-stub__edit',
          onClick: () =>
            emit(
              'select',
              (props.options ?? []).find((o) => o.value === 'edit') ?? { value: 'edit' }
            )
        })
      ])
  }
})

import { vSfx } from '@/sfx/directive'
import { motionStoreStub } from '@tests/fixtures/motion'
import GridItem from '@/views/deck/card-grid/grid-item.vue'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

function makeEditor({ is_selecting = false } = {}) {
  return {
    actions: {
      onSelectCard: vi.fn(),
      onMoveCards: vi.fn(),
      onDeleteCards: vi.fn(),
      onDeleteCardImmediate: vi.fn()
    },
    editCard: vi.fn(),
    selection: {
      is_selecting: ref(is_selecting)
    }
  }
}

function makeMobileEditor() {
  return { open_at: vi.fn() }
}

function mountGridItem({
  props = {},
  editor,
  mobile_editor,
  is_mobile = false,
  attachTo = document.body
} = {}) {
  const ed = editor ?? makeEditor()
  const is_mobile_ref = ref(is_mobile)
  mockUseMatchMedia.mockReturnValue(is_mobile_ref)
  layoutAnswer.value = { layout_mode: is_mobile ? 'bottom-dock' : 'side-dock' }
  const provide = { [cardEditorKey]: ed }
  if (mobile_editor !== undefined) provide[mobileCardEditorKey] = mobile_editor
  return {
    wrapper: mount(GridItem, {
      props: {
        card: { id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' },
        side: 'front',
        selected: false,
        ...props
      },
      attachTo,
      global: {
        provide,
        directives: { sfx: vSfx },
        stubs: { Card: CardStub, UiRadio: UiRadioStub, UiDropdownButton: UiDropdownButtonStub }
      }
    }),
    editor: ed,
    is_mobile_ref
  }
}

describe('GridItem (card-grid/grid-item.vue)', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
    mockEmitHoverSfx.mockClear()
    mockUseMatchMedia.mockReturnValue(ref(false))
    pressHoldArmMock.mockClear()
    pressHoldCancelMock.mockClear()
  })

  test('renders root with data-testid="grid-item"', () => {
    const { wrapper } = mountGridItem()
    expect(wrapper.find('[data-testid="grid-item"]').exists()).toBe(true)
  })

  describe('idle jiggle', () => {
    test('applies .jiggle while rearranging and not dragging', () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true, dragging: false } })
      expect(wrapper.find('[data-testid="grid-item"]').classes()).toContain('jiggle')
    })

    test('omits .jiggle while dragging — the dragged card opts out', () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true, dragging: true } })
      expect(wrapper.find('[data-testid="grid-item"]').classes()).not.toContain('jiggle')
    })

    test('omits .jiggle when not rearranging', () => {
      const { wrapper } = mountGridItem()
      expect(wrapper.find('[data-testid="grid-item"]').classes()).not.toContain('jiggle')
    })
  })

  test('initial side comes from the side prop', () => {
    const { wrapper } = mountGridItem({ props: { side: 'back' } })
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')
  })

  test('active_side re-syncs when the side prop changes', async () => {
    // Regression: active_side was only seeded once via ref(side), so changing
    // the deck default in Page Settings required a full page refresh to show.
    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('front')

    await wrapper.setProps({ side: 'back' })
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')
  })

  test('active_side re-syncs to the new side prop even after a manual flip', async () => {
    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    const card = wrapper.find('[data-testid="card-stub"]')

    // Manually flip back to 'front' so local state (front) matches the OLD
    // prop value — this is what forces the assertion below through the watch
    // rather than a coincidental match from the flip itself.
    await card.trigger('click')
    await card.trigger('click')
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('front')

    // Deck default changes to 'back' — without the watch, active_side (a ref
    // seeded once) would stay 'front' regardless of this prop update.
    await wrapper.setProps({ side: 'back' })
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')
  })

  test('clicking the card flips front → back and emits card.flip-away sfx when not selecting', async () => {
    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-away')
  })

  test('clicking again flips back → front and emits card.flip-back sfx', async () => {
    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    const card = wrapper.find('[data-testid="card-stub"]')

    await card.trigger('click')
    mockEmitSfx.mockClear()

    await card.trigger('click')
    expect(card.attributes('data-side')).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-back')
  })

  // ── a back-facing grid reads its own `side` prop, not a hardcoded 'back' ──

  test('on a back-facing grid, flipping away from the default emits card.flip-away', async () => {
    const { wrapper } = mountGridItem({ props: { side: 'back' } })
    const card = wrapper.find('[data-testid="card-stub"]')

    await card.trigger('click')

    expect(card.attributes('data-side')).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-away')
  })

  test('on a back-facing grid, flipping back to the default emits card.flip-back', async () => {
    const { wrapper } = mountGridItem({ props: { side: 'back' } })
    const card = wrapper.find('[data-testid="card-stub"]')

    await card.trigger('click')
    mockEmitSfx.mockClear()
    await card.trigger('click')

    expect(card.attributes('data-side')).toBe('back')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-back')
  })

  test('clicking the card during selection calls onSelectCard with the card id and does not flip', async () => {
    const editor = makeEditor({ is_selecting: true })
    const { wrapper } = mountGridItem({ props: { side: 'front' }, editor })
    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    expect(editor.actions.onSelectCard).toHaveBeenCalledWith(1)
    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('front')
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('renders the radio while selecting, with the selected prop forwarded', () => {
    const editor = makeEditor({ is_selecting: true })
    const { wrapper } = mountGridItem({ props: { selected: true }, editor })
    const radio = wrapper.find('[data-testid="ui-radio-stub"]')
    expect(radio.exists()).toBe(true)
    expect(radio.attributes('data-checked')).toBe('true')
  })

  test('omits the radio when not selecting', () => {
    const { wrapper } = mountGridItem()
    expect(wrapper.find('[data-testid="ui-radio-stub"]').exists()).toBe(false)
  })

  test('mirrors hover onto the radio active prop', async () => {
    const editor = makeEditor({ is_selecting: true })
    const { wrapper } = mountGridItem({ editor })
    const root = wrapper.find('[data-testid="grid-item"]')

    expect(wrapper.find('[data-testid="ui-radio-stub"]').attributes('data-active')).toBe('false')

    await root.trigger('mouseenter')
    expect(wrapper.find('[data-testid="ui-radio-stub"]').attributes('data-active')).toBe('true')

    await root.trigger('mouseleave')
    expect(wrapper.find('[data-testid="ui-radio-stub"]').attributes('data-active')).toBe('false')
  })

  test('renders the grid-item-menu when not selecting', () => {
    const { wrapper } = mountGridItem()
    expect(wrapper.find('[data-testid="grid-item-menu-stub"]').exists()).toBe(true)
  })

  test('hides the grid-item-menu while selecting', () => {
    const editor = makeEditor({ is_selecting: true })
    const { wrapper } = mountGridItem({ editor })
    expect(wrapper.find('[data-testid="grid-item-menu-stub"]').exists()).toBe(false)
  })

  test('onMenuSelect: select option routes to onSelectCard with the card id', async () => {
    const editor = makeEditor({ is_selecting: false })
    const { wrapper } = mountGridItem({ editor })
    await wrapper.find('[data-testid="grid-item-menu-stub__select"]').trigger('click')
    expect(editor.actions.onSelectCard).toHaveBeenCalledWith(1)
  })

  test('onMenuSelect: move option routes to onMoveCards with the card id', async () => {
    const editor = makeEditor({ is_selecting: false })
    const { wrapper } = mountGridItem({ editor })
    await wrapper.find('[data-testid="grid-item-menu-stub__move"]').trigger('click')
    expect(editor.actions.onMoveCards).toHaveBeenCalledWith(1)
  })

  test('onMenuSelect: delete option routes to onDeleteCards with the card id', async () => {
    const editor = makeEditor({ is_selecting: false })
    const { wrapper } = mountGridItem({ editor })
    await wrapper.find('[data-testid="grid-item-menu-stub__delete"]').trigger('click')
    expect(editor.actions.onDeleteCards).toHaveBeenCalledWith(1)
  })

  test('onMenuSelect: edit option routes to editCard with the card id', async () => {
    const editor = makeEditor({ is_selecting: false })
    const { wrapper } = mountGridItem({ editor })
    await wrapper.find('[data-testid="grid-item-menu-stub__edit"]').trigger('click')
    expect(editor.editCard).toHaveBeenCalledWith(1)
  })

  test('onMenuSelect: unknown value is a no-op', async () => {
    const editor = makeEditor({ is_selecting: false })
    const { wrapper } = mountGridItem({ editor })
    // Emit an unknown option value directly on the UiDropdownButton stub
    wrapper.findComponent(UiDropdownButtonStub).vm.$emit('select', { value: 'unknown' })
    expect(editor.actions.onSelectCard).not.toHaveBeenCalled()
    expect(editor.actions.onMoveCards).not.toHaveBeenCalled()
    expect(editor.actions.onDeleteCards).not.toHaveBeenCalled()
    expect(editor.editCard).not.toHaveBeenCalled()
  })

  // ── selection guard (non-collapsed selection) ─────────────────

  test('onCardClick does NOT flip when window.getSelection() is non-collapsed', async () => {
    // A click that ends a text-drag should not also flip the card.
    const origGetSelection = window.getSelection
    window.getSelection = () => ({ isCollapsed: false })

    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('front')
    expect(mockEmitSfx).not.toHaveBeenCalled()

    window.getSelection = origGetSelection
  })

  test('onCardClick DOES flip when window.getSelection() is collapsed', async () => {
    const origGetSelection = window.getSelection
    window.getSelection = () => ({ isCollapsed: true })

    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-away')

    window.getSelection = origGetSelection
  })

  test('onCardClick DOES flip when window.getSelection() returns null', async () => {
    const origGetSelection = window.getSelection
    window.getSelection = () => null

    const { wrapper } = mountGridItem({ props: { side: 'front' } })
    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    expect(wrapper.find('[data-testid="card-stub"]').attributes('data-side')).toBe('back')

    window.getSelection = origGetSelection
  })

  // ── onCardMouseDown / multi-click prevention ──────────────────

  test('onCardMouseDown calls preventDefault when detail > 1', async () => {
    const { wrapper } = mountGridItem()
    const card = wrapper.find('[data-testid="card-stub"]')
    let prevented = false
    // Dispatch a real mousedown with detail=2 (double-click counter)
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 })
    vi.spyOn(event, 'preventDefault').mockImplementation(() => {
      prevented = true
    })
    card.element.dispatchEvent(event)
    expect(prevented).toBe(true)
  })

  test('onCardMouseDown does NOT call preventDefault when detail === 1', () => {
    const { wrapper } = mountGridItem()
    const card = wrapper.find('[data-testid="card-stub"]')
    let prevented = false
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 })
    vi.spyOn(event, 'preventDefault').mockImplementation(() => {
      prevented = true
    })
    card.element.dispatchEvent(event)
    expect(prevented).toBe(false)
  })

  // ── mobile tap behavior ──────────────────────────────────────

  test('below md a tap calls mobile_editor.open_at(card.client_id) instead of flipping', async () => {
    const mobile_editor = makeMobileEditor()
    const { wrapper } = mountGridItem({ is_mobile: true, mobile_editor })
    const card = wrapper.find('[data-testid="card-stub"]')
    const side_before = card.attributes('data-side')

    await card.trigger('click')

    expect(mobile_editor.open_at).toHaveBeenCalledWith('c1')
    // Side must not change — the editor opened instead of flipping
    expect(card.attributes('data-side')).toBe(side_before)
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('below md a tap is a no-op when no mobile_editor is provided', async () => {
    const { wrapper } = mountGridItem({ is_mobile: true })
    const card = wrapper.find('[data-testid="card-stub"]')
    const side_before = card.attributes('data-side')

    await card.trigger('click')

    // No crash, no flip
    expect(card.attributes('data-side')).toBe(side_before)
  })

  test('below md a tap while selecting still calls onSelectCard', async () => {
    const editor = makeEditor({ is_selecting: true })
    const mobile_editor = makeMobileEditor()
    const { wrapper } = mountGridItem({ is_mobile: true, editor, mobile_editor })

    await wrapper.find('[data-testid="card-stub"]').trigger('click')

    // Selection takes priority over mobile editor
    expect(editor.actions.onSelectCard).toHaveBeenCalledWith(1)
    expect(mobile_editor.open_at).not.toHaveBeenCalled()
  })

  test('at md+ a click flips the card (not the mobile editor)', async () => {
    const mobile_editor = makeMobileEditor()
    const { wrapper } = mountGridItem({ is_mobile: false, mobile_editor })
    const card = wrapper.find('[data-testid="card-stub"]')

    await card.trigger('click')

    expect(mobile_editor.open_at).not.toHaveBeenCalled()
    expect(card.attributes('data-side')).toBe('back')
  })

  // ── mode arbitration on pointerdown ──────────────────────────

  describe('mode arbitration on pointerdown', () => {
    test('a touch pointerdown in normal mode arms a hold that calls the dropdown show()', async () => {
      const { wrapper } = mountGridItem()
      await wrapper.find('[data-testid="grid-item"]').trigger('pointerdown', {
        pointerType: 'touch'
      })

      expect(pressHoldArmMock).toHaveBeenCalledTimes(1)
    })

    test('a mouse pointerdown does NOT arm the hold — desktop hovers the menu', async () => {
      const { wrapper } = mountGridItem()
      await wrapper.find('[data-testid="grid-item"]').trigger('pointerdown', {
        pointerType: 'mouse'
      })

      expect(pressHoldArmMock).not.toHaveBeenCalled()
    })

    test('rearranging mode does NOT arm the hold — the grid owns pointerdown for pickup', async () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true } })
      await wrapper.find('[data-testid="grid-item"]').trigger('pointerdown', {
        pointerType: 'touch'
      })

      expect(pressHoldArmMock).not.toHaveBeenCalled()
    })

    test('is_selecting also does NOT arm the hold', async () => {
      const editor = makeEditor({ is_selecting: true })
      const { wrapper } = mountGridItem({ editor })
      await wrapper.find('[data-testid="grid-item"]').trigger('pointerdown', {
        pointerType: 'touch'
      })

      expect(pressHoldArmMock).not.toHaveBeenCalled()
    })
  })

  // ── v-sfx hover binding ────────────────────────────────────

  describe('v-sfx hover binding', () => {
    function hoverRoot(wrapper) {
      wrapper
        .find('[data-testid="grid-item"]')
        .element.dispatchEvent(
          new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' })
        )
    }

    test('plain browsing (neither selecting nor rearranging) still plays ui.hover', () => {
      // This is the case that regressed: the hover binding must not require
      // is_selecting or rearranging to resolve to a hover sound.
      const { wrapper } = mountGridItem()
      hoverRoot(wrapper)
      expect(mockEmitHoverSfx).toHaveBeenCalledWith('ui.hover')
    })

    test('while selecting, hover still plays ui.hover', () => {
      const editor = makeEditor({ is_selecting: true })
      const { wrapper } = mountGridItem({ editor })
      hoverRoot(wrapper)
      expect(mockEmitHoverSfx).toHaveBeenCalledWith('ui.hover')
    })

    test('while rearranging, hover still plays ui.hover', () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true } })
      hoverRoot(wrapper)
      expect(mockEmitHoverSfx).toHaveBeenCalledWith('ui.hover')
    })
  })

  // ── reorder-mode corner delete button ────────────────────────
  // The button is a reorder-mode-only affordance — it must never appear
  // alongside the selection radio or the idle-mode more-menu.

  describe('reorder-mode corner delete button', () => {
    test('renders only when rearranging', () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true } })
      expect(wrapper.find('[data-testid="card-grid-item__delete-button"]').exists()).toBe(true)
    })

    test('is absent while selecting', () => {
      const editor = makeEditor({ is_selecting: true })
      const { wrapper } = mountGridItem({ editor })
      expect(wrapper.find('[data-testid="card-grid-item__delete-button"]').exists()).toBe(false)
    })

    test('is absent in idle mode (not rearranging, not selecting)', () => {
      const { wrapper } = mountGridItem()
      expect(wrapper.find('[data-testid="card-grid-item__delete-button"]').exists()).toBe(false)
    })

    test('clicking it calls onDeleteCardImmediate with the card id and the positioned grid cell, never confirmDelete/onDeleteCards', async () => {
      const editor = makeEditor()
      const grid_cell = document.createElement('div')
      grid_cell.setAttribute('data-testid', 'card-grid__item')
      document.body.appendChild(grid_cell)

      const { wrapper } = mountGridItem({
        props: { card: { id: 9, client_id: 'c9' }, rearranging: true },
        editor,
        attachTo: grid_cell
      })

      await wrapper.find('[data-testid="card-grid-item__delete-button"]').trigger('click')

      expect(editor.actions.onDeleteCardImmediate).toHaveBeenCalledWith(9, grid_cell)
      expect(editor.actions.onDeleteCards).not.toHaveBeenCalled()

      wrapper.unmount()
      grid_cell.remove()
    })

    test('its pointerdown.stop keeps the ancestor grid drag-start listener from firing', () => {
      const { wrapper } = mountGridItem({ props: { rearranging: true } })
      const outerAncestorHandler = vi.fn()
      const outer = document.createElement('div')
      outer.addEventListener('pointerdown', outerAncestorHandler)
      outer.appendChild(wrapper.element)
      document.body.appendChild(outer)

      const button = wrapper.find('[data-testid="card-grid-item__delete-button"]').element
      const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
      button.dispatchEvent(event)

      expect(outerAncestorHandler).not.toHaveBeenCalled()

      outer.remove()
    })
  })

  // ── card-menu delete path stays unchanged ────────────────────

  describe('card-menu delete path', () => {
    test('the more-menu delete option still routes through onDeleteCards, not onDeleteCardImmediate', async () => {
      const editor = makeEditor({ is_selecting: false })
      const { wrapper } = mountGridItem({ editor })

      await wrapper.find('[data-testid="grid-item-menu-stub__delete"]').trigger('click')

      expect(editor.actions.onDeleteCards).toHaveBeenCalledWith(1)
      expect(editor.actions.onDeleteCardImmediate).not.toHaveBeenCalled()
    })
  })
})
