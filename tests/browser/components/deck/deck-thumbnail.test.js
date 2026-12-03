import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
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

import { DeckThumbnail } from '@tests/support/components/deck/deck-thumbnail/deck-thumbnail.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── Helpers ───────────────────────────────────────────────────────────────────

const stubs = { UiTappable: UiTappableStub }

function withDeck(deckOverrides = {}, extraProps = {}) {
  return { deck: { title: 'Test Deck', ...deckOverrides }, ...extraProps }
}

// ── Root element ───────────────────────────────────────────────────────────────

describe('DeckThumbnail', () => {
  test('renders the root element with testid', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
    expect(thumbnail.root.exists()).toBe(true)
  })

  // ── Card component ───────────────────────────────────────────────────────────

  test('renders a Card component with side=cover', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
    const card = thumbnail.card
    expect(card.exists()).toBe(true)
    expect(card.props('side')).toBe('cover')
  })

  test('passes deck.cover_config to the Card component', () => {
    const cover_config = { bg_color: 'blue-500', pattern: 'stars' }
    const thumbnail = DeckThumbnail.mount({
      shallow: true,
      props: withDeck({ cover_config }),
      stubs
    })
    expect(thumbnail.card.props('cover_config')).toEqual(cover_config)
  })

  test('passes undefined cover_config when deck has none', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck({}), stubs })
    expect(thumbnail.card.props('cover_config')).toBeUndefined()
  })

  // ── Title ────────────────────────────────────────────────────────────────────

  test('shows deck title by default', () => {
    const thumbnail = DeckThumbnail.mount({
      shallow: true,
      props: withDeck({ title: 'My Deck' }),
      stubs
    })
    expect(thumbnail.text()).toContain('My Deck')
  })

  test('hides title when hide_title is true', () => {
    const thumbnail = DeckThumbnail.mount({
      shallow: true,
      props: { deck: { title: 'My Deck' }, hide_title: true },
      stubs
    })
    expect(thumbnail.text()).not.toContain('My Deck')
  })

  // ── Optional deck prop ────────────────────────────────────────────────────────

  test('renders without crashing when deck prop is not provided', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: {}, stubs })
    expect(thumbnail.root.exists()).toBe(true)
  })

  test('passes undefined cover_config to Card when deck is not provided', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: {}, stubs })
    expect(thumbnail.card.props('cover_config')).toBeUndefined()
  })

  test('shows empty title when deck is not provided', () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: {}, stubs })
    expect(thumbnail.text()).toBe('')
  })

  // ── actions slot ──────────────────────────────────────────────────────────────

  test('renders the actions slot above the title', () => {
    const thumbnail = DeckThumbnail.mount({
      shallow: true,
      props: { deck: { title: 'My Deck' } },
      slots: { actions: '<button data-testid="thumbnail-action">act</button>' },
      stubs
    })
    expect(SlotProbe.in(thumbnail, 'thumbnail-action').exists).toBe(true)
  })

  // ── corner-action slot ──────────────────────────────────────────

  describe('corner-action slot', () => {
    test('does not render the corner-action wrapper when the slot is not provided', () => {
      const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
      expect(thumbnail.corner_action.exists()).toBe(false)
    })

    test('renders the corner-action wrapper and slot content when the slot is provided', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'My Deck' } },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        stubs
      })
      expect(thumbnail.corner_action.exists()).toBe(true)
      expect(SlotProbe.in(thumbnail, 'corner-button').exists).toBe(true)
    })
  })

  // ── card-count label ────────────────────────────────────────────

  describe('card-count label', () => {
    test('does not render the card-count label when deck.card_count is undefined', () => {
      const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
      expect(thumbnail.card_count.exists()).toBe(false)
    })

    test('renders the card-count label when deck.card_count is defined', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({ card_count: 5 }),
        stubs
      })
      const label = thumbnail.card_count
      expect(label.exists()).toBe(true)
      expect(label.text()).toContain('5')
    })

    test('renders the card-count label even when card_count is 0', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({ card_count: 0 }),
        stubs
      })
      expect(thumbnail.card_count.exists()).toBe(true)
    })

    describe('visibility', () => {
      let thumbnail

      afterEach(() => thumbnail?.unmount())

      test('is hidden until hover by default', () => {
        thumbnail = DeckThumbnail.mount({
          shallow: true,
          props: { deck: { title: 'd', card_count: 5 } },
          stubs,
          attachTo: document.body
        })
        expect(getComputedStyle(thumbnail.card_count.element).opacity).toBe('0')
      })

      test('is visible without hover when card_count_always_visible is set', () => {
        thumbnail = DeckThumbnail.mount({
          shallow: true,
          props: { deck: { title: 'd', card_count: 5 }, card_count_always_visible: true },
          stubs,
          attachTo: document.body
        })
        expect(getComputedStyle(thumbnail.card_count.element).opacity).toBe('1')
      })
    })
  })

  // ── press event ───────────────────────────────────────────────────────────────

  test('emits press when the tappable is tapped', async () => {
    const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
    await thumbnail.root.trigger('click')
    expect(thumbnail.emitted('press')).toBeTruthy()
    expect(thumbnail.emitted('press')).toHaveLength(1)
  })

  // ── rearranging/dragging/corner_action_always_visible ───────────

  describe('rearranging/dragging/corner_action_always_visible', () => {
    test('rearranging adds pointer-events-none select-none to the Card and cursor-grab to the root', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { rearranging: true }),
        stubs
      })
      const card = thumbnail.card
      expect(card.classes()).toContain('pointer-events-none')
      expect(card.classes()).toContain('select-none')
      expect(thumbnail.root.classes()).toContain('cursor-grab')
    })

    test('not rearranging keeps the default hover-scale classes and drops cursor-grab', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { rearranging: false }),
        stubs
      })
      const root = thumbnail.root
      expect(root.classes()).not.toContain('cursor-grab')
      expect(root.classes()).toContain('cursor-pointer')
    })

    test('dragging adds drop-shadow-sm to the root', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { dragging: true }),
        stubs
      })
      expect(thumbnail.root.classes()).toContain('drop-shadow-sm')
    })

    test('not dragging omits drop-shadow-sm', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { dragging: false }),
        stubs
      })
      expect(thumbnail.root.classes()).not.toContain('drop-shadow-sm')
    })

    test('corner_action_always_visible keeps the corner-action slot visible without hover', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'X' }, corner_action_always_visible: true },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        stubs
      })
      const corner = thumbnail.corner_action
      expect(corner.classes()).toContain('opacity-100')
      expect(corner.classes()).toContain('pointer-events-auto')
    })

    test('defaults to hover-only visibility for the corner-action slot', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'X' } },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        stubs
      })
      const corner = thumbnail.corner_action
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
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { active: true }),
        stubs
      })
      expect(thumbnail.root.attributes('data-tap-active')).toBe('true')
    })

    test('active=false (default) leaves data-tap-active unset', () => {
      const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
      expect(thumbnail.root.attributes('data-tap-active')).toBeUndefined()
    })

    test('active=true keeps the corner-action visible without hover', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'X' }, active: true },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        stubs
      })
      const corner = thumbnail.corner_action
      expect(corner.classes()).toContain('opacity-100')
      expect(corner.classes()).toContain('pointer-events-auto')
    })
  })

  // ── lock badge / locked prop precedence ─────────────────────────
  // `is_locked = locked ?? deck?.is_locked ?? false` — the `locked` prop always
  // wins when explicitly set, even against a contradicting deck.is_locked.

  describe('lock badge', () => {
    test('does not render the lock badge when neither locked nor deck.is_locked is set', () => {
      const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
      expect(thumbnail.lock.exists()).toBe(false)
    })

    // The `locked` prop defaults to `undefined` (not `false`) so this fallback
    // to `deck.is_locked` fires for the deck-header caller, which never passes
    // `locked` — guards the Vue absent-Boolean-to-`false` coercion gotcha.
    test('renders the lock badge when deck.is_locked is true and locked is unset', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({ is_locked: true }),
        stubs
      })
      expect(thumbnail.lock.exists()).toBe(true)
    })

    test('locked=false hides the badge even when deck.is_locked is true', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({ is_locked: true }, { locked: false }),
        stubs
      })
      expect(thumbnail.lock.exists()).toBe(false)
    })

    test('locked=true shows the badge even when deck.is_locked is false', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({ is_locked: false }, { locked: true }),
        stubs
      })
      expect(thumbnail.lock.exists()).toBe(true)
    })

    test('marks the thumbnail locked (dims the cover) when locked', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { locked: true }),
        stubs
      })
      expect(thumbnail.root.attributes('data-locked')).toBe('true')
    })

    test('is not marked locked when not locked', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { locked: false }),
        stubs
      })
      expect(thumbnail.root.attributes('data-locked')).toBeUndefined()
    })

    test('emits press when tapped while locked — the badge does not block taps', async () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { locked: true }),
        stubs
      })
      await thumbnail.root.trigger('click')
      expect(thumbnail.emitted('press')).toHaveLength(1)
    })

    test('is inert — pointer-events-none so it never intercepts taps', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { locked: true }),
        stubs
      })
      expect(thumbnail.lock.classes()).toContain('pointer-events-none')
    })
  })

  // ── lock/corner-action swap ─────────────────────────────────────
  // With no corner-action slot (deck-header context) the lock stays put. With
  // one (dashboard grid), the lock and corner-action swap on hover/active —
  // never both visible at rest.

  describe('lock/corner-action swap', () => {
    test('lock stays visible at rest and on hover when no corner-action slot is provided', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: withDeck({}, { locked: true }),
        stubs
      })
      expect(thumbnail.lock.classes()).toContain('opacity-100')
    })

    function withCornerAction(extraProps = {}) {
      return {
        shallow: true,
        props: { deck: { title: 'X' }, locked: true, ...extraProps },
        slots: { 'corner-action': '<button data-testid="corner-button">act</button>' },
        stubs
      }
    }

    test('lock is visible at rest (not hovered/active) when a corner-action slot is provided', () => {
      const thumbnail = DeckThumbnail.mount(withCornerAction())
      const lock = thumbnail.lock
      expect(lock.classes()).toContain('opacity-100')
      expect(lock.classes()).not.toContain('opacity-0')
    })

    test('corner_action_always_visible hides the lock while the corner-action stays shown', () => {
      const thumbnail = DeckThumbnail.mount(
        withCornerAction({ corner_action_always_visible: true })
      )
      expect(thumbnail.lock.classes()).toContain('opacity-0')
      expect(thumbnail.corner_action.classes()).toContain('opacity-100')
    })

    test('active hides the lock while the corner-action stays shown', () => {
      const thumbnail = DeckThumbnail.mount(withCornerAction({ active: true }))
      expect(thumbnail.lock.classes()).toContain('opacity-0')
      expect(thumbnail.corner_action.classes()).toContain('opacity-100')
    })
  })

  // ── sfx prop spread (obligation 7) ───────────────────────────────────────────

  describe('sfx prop — default + override', () => {
    test('passes { hover: "ui.hover" } to UiTappable when sfx prop is omitted', () => {
      const thumbnail = DeckThumbnail.mount({ shallow: true, props: withDeck(), stubs })
      const sfx = thumbnail.tappable.props('sfx')
      expect(sfx).toEqual({ hover: 'ui.hover' })
    })

    test('merges caller sfx over the default so both hover and custom key are present', () => {
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'X' }, sfx: { press: 'ui.press' } },
        stubs
      })
      const sfx = thumbnail.tappable.props('sfx')
      expect(sfx.hover).toEqual('ui.hover')
      expect(sfx.press).toBe('ui.press')
    })

    test('caller-supplied hover overrides the default', () => {
      const custom_hover = 'ui.select'
      const thumbnail = DeckThumbnail.mount({
        shallow: true,
        props: { deck: { title: 'X' }, sfx: { hover: custom_hover } },
        stubs
      })
      const sfx = thumbnail.tappable.props('sfx')
      expect(sfx.hover).toEqual(custom_hover)
    })
  })
})
