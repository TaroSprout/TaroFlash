import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, useAttrs } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { coarseRef } = vi.hoisted(() => ({
  coarseRef: { value: true }
}))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => coarseRef
}))

// GSAP pulled in transitively via Card
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Stubs ──────────────────────────────────────────────────────────────────────

// UiTappable stub — renders slot content and forwards attrs so `data-testid`
// lands on the DOM and child components (Card) are visible to findComponent.
const UiTappableStub = defineComponent({
  name: 'UiTappable',
  inheritAttrs: false,
  props: ['sfx', 'as', 'animate', 'triggerAt', 'active'],
  emits: ['tap'],
  setup(props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          ...attrs,
          'data-tap-active': props.active || null,
          onClick: (e) => emit('tap', e)
        },
        slots.default?.()
      )
  }
})

// ── Imports ───────────────────────────────────────────────────────────────────

import DeckThumbnail from '@/components/deck/deck-thumbnail.vue'
import { computedStyleOf } from '@tests/helpers/computed-style'

// ── Helpers ───────────────────────────────────────────────────────────────────

function mount(props = {}) {
  return shallowMount(DeckThumbnail, {
    props,
    global: { stubs: { UiTappable: UiTappableStub } }
  })
}

function mountWithDeck(deckOverrides = {}, extraProps = {}) {
  return mount({ deck: { title: 'Test Deck', ...deckOverrides }, ...extraProps })
}

// ── Root element ───────────────────────────────────────────────────────────────

describe('DeckThumbnail', () => {
  test('renders the root element with testid', () => {
    const wrapper = mountWithDeck()
    expect(wrapper.find('[data-testid="deck-thumbnail"]').exists()).toBe(true)
  })

  // ── Card component ───────────────────────────────────────────────────────────

  test('renders a Card component with side=cover', () => {
    const wrapper = mountWithDeck()
    const card = wrapper.findComponent({ name: 'Card' })
    expect(card.exists()).toBe(true)
    expect(card.props('side')).toBe('cover')
  })

  test('passes deck.cover_config to the Card component', () => {
    const cover_config = { bg_color: 'blue-500', pattern: 'stars' }
    const wrapper = mountWithDeck({ cover_config })
    expect(wrapper.findComponent({ name: 'Card' }).props('cover_config')).toEqual(cover_config)
  })

  test('passes undefined cover_config when deck has none', () => {
    const wrapper = mountWithDeck({})
    expect(wrapper.findComponent({ name: 'Card' }).props('cover_config')).toBeUndefined()
  })

  // ── Title ────────────────────────────────────────────────────────────────────

  test('shows deck title by default', () => {
    const wrapper = mountWithDeck({ title: 'My Deck' })
    expect(wrapper.text()).toContain('My Deck')
  })

  test('hides title when hide_title is true', () => {
    const wrapper = mount({ deck: { title: 'My Deck' }, hide_title: true })
    expect(wrapper.text()).not.toContain('My Deck')
  })

  // ── Optional deck prop ────────────────────────────────────────────────────────

  test('renders without crashing when deck prop is not provided', () => {
    const wrapper = mount({})
    expect(wrapper.find('[data-testid="deck-thumbnail"]').exists()).toBe(true)
  })

  test('passes undefined cover_config to Card when deck is not provided', () => {
    const wrapper = mount({})
    expect(wrapper.findComponent({ name: 'Card' }).props('cover_config')).toBeUndefined()
  })

  test('shows empty title when deck is not provided', () => {
    const wrapper = mount({})
    expect(wrapper.text()).toBe('')
  })

  // ── actions slot ──────────────────────────────────────────────────────────────

  test('renders the actions slot above the title', () => {
    const wrapper = shallowMount(DeckThumbnail, {
      props: { deck: { title: 'My Deck' } },
      slots: { actions: '<button data-testid="thumbnail-action">act</button>' },
      global: { stubs: { UiTappable: UiTappableStub } }
    })
    expect(wrapper.find('[data-testid="thumbnail-action"]').exists()).toBe(true)
  })

  // ── corner-action slot ──────────────────────────────────────────

  describe('corner-action slot', () => {
    test('does not render the corner-action wrapper when the slot is not provided', () => {
      const wrapper = mountWithDeck()
      expect(wrapper.find('[data-testid="deck-thumbnail__corner-action"]').exists()).toBe(false)
    })

    test('renders the corner-action wrapper and slot content when the slot is provided', () => {
      const wrapper = shallowMount(DeckThumbnail, {
        props: { deck: { title: 'My Deck' } },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        global: { stubs: { UiTappable: UiTappableStub } }
      })
      expect(wrapper.find('[data-testid="deck-thumbnail__corner-action"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="corner-button"]').exists()).toBe(true)
    })
  })

  // ── card-count label ────────────────────────────────────────────

  describe('card-count label', () => {
    test('does not render the card-count label when deck.card_count is undefined', () => {
      const wrapper = mountWithDeck()
      expect(wrapper.find('[data-testid="deck-thumbnail__card-count"]').exists()).toBe(false)
    })

    test('renders the card-count label when deck.card_count is defined', () => {
      const wrapper = mountWithDeck({ card_count: 5 })
      const label = wrapper.find('[data-testid="deck-thumbnail__card-count"]')
      expect(label.exists()).toBe(true)
      expect(label.text()).toContain('5')
    })

    test('renders the card-count label even when card_count is 0', () => {
      const wrapper = mountWithDeck({ card_count: 0 })
      expect(wrapper.find('[data-testid="deck-thumbnail__card-count"]').exists()).toBe(true)
    })

    describe('visibility', () => {
      let wrapper

      afterEach(() => wrapper?.unmount())

      test('is hidden until hover by default', () => {
        wrapper = shallowMount(DeckThumbnail, {
          props: { deck: { title: 'd', card_count: 5 } },
          global: { stubs: { UiTappable: UiTappableStub } },
          attachTo: document.body
        })
        expect(computedStyleOf(wrapper, 'deck-thumbnail__card-count').opacity).toBe('0')
      })

      test('is visible without hover when card_count_always_visible is set', () => {
        wrapper = shallowMount(DeckThumbnail, {
          props: { deck: { title: 'd', card_count: 5 }, card_count_always_visible: true },
          global: { stubs: { UiTappable: UiTappableStub } },
          attachTo: document.body
        })
        expect(computedStyleOf(wrapper, 'deck-thumbnail__card-count').opacity).toBe('1')
      })
    })
  })

  // ── press event ───────────────────────────────────────────────────────────────

  test('emits press when the tappable is tapped', async () => {
    const wrapper = mountWithDeck()
    await wrapper.find('[data-testid="deck-thumbnail"]').trigger('click')
    expect(wrapper.emitted('press')).toBeTruthy()
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  // ── rearranging/dragging/corner_action_always_visible ───────────

  describe('rearranging/dragging/corner_action_always_visible', () => {
    test('rearranging adds pointer-events-none select-none to the Card and cursor-grab to the root', () => {
      const wrapper = mountWithDeck({}, { rearranging: true })
      const card = wrapper.findComponent({ name: 'Card' })
      expect(card.classes()).toContain('pointer-events-none')
      expect(card.classes()).toContain('select-none')
      expect(wrapper.find('[data-testid="deck-thumbnail"]').classes()).toContain('cursor-grab')
    })

    test('not rearranging keeps the default hover-scale classes and drops cursor-grab', () => {
      const wrapper = mountWithDeck({}, { rearranging: false })
      const root = wrapper.find('[data-testid="deck-thumbnail"]')
      expect(root.classes()).not.toContain('cursor-grab')
      expect(root.classes()).toContain('cursor-pointer')
    })

    test('dragging adds drop-shadow-sm to the root', () => {
      const wrapper = mountWithDeck({}, { dragging: true })
      expect(wrapper.find('[data-testid="deck-thumbnail"]').classes()).toContain('drop-shadow-sm')
    })

    test('not dragging omits drop-shadow-sm', () => {
      const wrapper = mountWithDeck({}, { dragging: false })
      expect(wrapper.find('[data-testid="deck-thumbnail"]').classes()).not.toContain(
        'drop-shadow-sm'
      )
    })

    test('corner_action_always_visible keeps the corner-action slot visible without hover', () => {
      const wrapper = shallowMount(DeckThumbnail, {
        props: { deck: { title: 'X' }, corner_action_always_visible: true },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        global: { stubs: { UiTappable: UiTappableStub } }
      })
      const corner = wrapper.find('[data-testid="deck-thumbnail__corner-action"]')
      expect(corner.classes()).toContain('opacity-100')
      expect(corner.classes()).toContain('pointer-events-auto')
    })

    test('defaults to hover-only visibility for the corner-action slot', () => {
      const wrapper = shallowMount(DeckThumbnail, {
        props: { deck: { title: 'X' } },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        global: { stubs: { UiTappable: UiTappableStub } }
      })
      const corner = wrapper.find('[data-testid="deck-thumbnail__corner-action"]')
      expect(corner.classes()).toContain('opacity-0')
      expect(corner.classes()).not.toContain('opacity-100')
    })
  })

  // ── active prop ──────────────────────────────────────────────
  // Forwards to UiTappable's `active`, so the root carries data-tap-active —
  // never assert classes for this. The corner-action also stays visible while
  // active (it normally hover-fades).

  describe('active prop', () => {
    test('active=true forwards to UiTappable and sets data-tap-active on the root', () => {
      const wrapper = mountWithDeck({}, { active: true })
      expect(wrapper.find('[data-testid="deck-thumbnail"]').attributes('data-tap-active')).toBe(
        'true'
      )
    })

    test('active=false (default) leaves data-tap-active unset', () => {
      const wrapper = mountWithDeck()
      expect(
        wrapper.find('[data-testid="deck-thumbnail"]').attributes('data-tap-active')
      ).toBeUndefined()
    })

    test('active=true keeps the corner-action visible without hover', () => {
      const wrapper = shallowMount(DeckThumbnail, {
        props: { deck: { title: 'X' }, active: true },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        global: { stubs: { UiTappable: UiTappableStub } }
      })
      const corner = wrapper.find('[data-testid="deck-thumbnail__corner-action"]')
      expect(corner.classes()).toContain('opacity-100')
      expect(corner.classes()).toContain('pointer-events-auto')
    })
  })

  // ── lock badge / locked prop precedence ─────────────────────────
  // `is_locked = locked ?? deck?.is_locked ?? false` — the `locked` prop always
  // wins when explicitly set, even against a contradicting deck.is_locked.

  describe('lock badge', () => {
    test('does not render the lock badge when neither locked nor deck.is_locked is set', () => {
      const wrapper = mountWithDeck()
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').exists()).toBe(false)
    })

    // The `locked` prop defaults to `undefined` (not `false`) so this fallback
    // to `deck.is_locked` fires for the deck-header caller, which never passes
    // `locked` — guards the Vue absent-Boolean-to-`false` coercion gotcha.
    test('renders the lock badge when deck.is_locked is true and locked is unset', () => {
      const wrapper = mountWithDeck({ is_locked: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').exists()).toBe(true)
    })

    test('locked=false hides the badge even when deck.is_locked is true', () => {
      const wrapper = mountWithDeck({ is_locked: true }, { locked: false })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').exists()).toBe(false)
    })

    test('locked=true shows the badge even when deck.is_locked is false', () => {
      const wrapper = mountWithDeck({ is_locked: false }, { locked: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').exists()).toBe(true)
    })

    test('marks the thumbnail locked (dims the cover) when locked', () => {
      const wrapper = mountWithDeck({}, { locked: true })
      expect(wrapper.find('[data-testid="deck-thumbnail"]').attributes('data-locked')).toBe('true')
    })

    test('is not marked locked when not locked', () => {
      const wrapper = mountWithDeck({}, { locked: false })
      expect(
        wrapper.find('[data-testid="deck-thumbnail"]').attributes('data-locked')
      ).toBeUndefined()
    })

    test('emits press when tapped while locked — the badge does not block taps', async () => {
      const wrapper = mountWithDeck({}, { locked: true })
      await wrapper.find('[data-testid="deck-thumbnail"]').trigger('click')
      expect(wrapper.emitted('press')).toHaveLength(1)
    })

    test('is inert — pointer-events-none so it never intercepts taps', () => {
      const wrapper = mountWithDeck({}, { locked: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').classes()).toContain(
        'pointer-events-none'
      )
    })
  })

  // ── lock/corner-action swap ─────────────────────────────────────
  // With no corner-action slot (deck-header context) the lock stays put. With
  // one (dashboard grid), the lock and corner-action swap on hover/active —
  // never both visible at rest.

  describe('lock/corner-action swap', () => {
    test('lock stays visible at rest and on hover when no corner-action slot is provided', () => {
      const wrapper = mountWithDeck({}, { locked: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').classes()).toContain(
        'opacity-100'
      )
    })

    function mountWithCornerAction(extraProps = {}) {
      return shallowMount(DeckThumbnail, {
        props: { deck: { title: 'X' }, locked: true, ...extraProps },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        global: { stubs: { UiTappable: UiTappableStub } }
      })
    }

    test('lock is visible at rest (not hovered/active) when a corner-action slot is provided', () => {
      const wrapper = mountWithCornerAction()
      const lock = wrapper.find('[data-testid="deck-thumbnail__lock"]')
      expect(lock.classes()).toContain('opacity-100')
      expect(lock.classes()).not.toContain('opacity-0')
    })

    test('corner_action_always_visible hides the lock while the corner-action stays shown', () => {
      const wrapper = mountWithCornerAction({ corner_action_always_visible: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').classes()).toContain('opacity-0')
      expect(wrapper.find('[data-testid="deck-thumbnail__corner-action"]').classes()).toContain(
        'opacity-100'
      )
    })

    test('active hides the lock while the corner-action stays shown', () => {
      const wrapper = mountWithCornerAction({ active: true })
      expect(wrapper.find('[data-testid="deck-thumbnail__lock"]').classes()).toContain('opacity-0')
      expect(wrapper.find('[data-testid="deck-thumbnail__corner-action"]').classes()).toContain(
        'opacity-100'
      )
    })
  })

  // ── sfx prop spread (obligation 7) ───────────────────────────────────────────

  describe('sfx prop — default + override', () => {
    test('passes { hover: "ui.hover" } to UiTappable when sfx prop is omitted', () => {
      const wrapper = mountWithDeck()
      const sfx = wrapper.findComponent(UiTappableStub).props('sfx')
      expect(sfx).toEqual({ hover: 'ui.hover' })
    })

    test('merges caller sfx over the default so both hover and custom key are present', () => {
      const wrapper = mount({ deck: { title: 'X' }, sfx: { press: 'ui.press' } })
      const sfx = wrapper.findComponent(UiTappableStub).props('sfx')
      expect(sfx.hover).toEqual('ui.hover')
      expect(sfx.press).toBe('ui.press')
    })

    test('caller-supplied hover overrides the default', () => {
      const custom_hover = 'ui.select'
      const wrapper = mount({ deck: { title: 'X' }, sfx: { hover: custom_hover } })
      const sfx = wrapper.findComponent(UiTappableStub).props('sfx')
      expect(sfx.hover).toEqual(custom_hover)
    })
  })
})
