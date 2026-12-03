import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

// GSAP pulled in transitively via Card
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiTappableStub = defineComponent({
  name: 'UiTappable',
  inheritAttrs: false,
  props: ['sfx', 'as'],
  emits: ['tap'],
  setup(_props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          ...attrs,
          onClick: (e) => emit('tap', e)
        },
        slots.default?.()
      )
  }
})

// ── Imports ───────────────────────────────────────────────────────────────────

import { NewDeckCard } from '@tests/support/components/deck/new-deck-card/new-deck-card.js'

// ── Helpers ───────────────────────────────────────────────────────────────────

const stubs = { UiTappable: UiTappableStub }

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('NewDeckCard', () => {
  test('renders the root element with testid', () => {
    const new_deck_card = NewDeckCard.mount({ shallow: true, stubs })
    expect(new_deck_card.root.exists()).toBe(true)
  })

  test('renders a Card component with side=front', () => {
    const new_deck_card = NewDeckCard.mount({ shallow: true, stubs })
    const card = new_deck_card.card
    expect(card.exists()).toBe(true)
    expect(card.props('side')).toBe('front')
  })

  test('renders the outline with the new-deck-card label text', () => {
    // Card renders its #front slot only when fully mounted — Card is stubbed
    // (and its slot content discarded) under shallowMount.
    const new_deck_card = NewDeckCard.mount({ stubs })
    const outline = new_deck_card.outline
    expect(outline.exists()).toBe(true)
    expect(outline.text()).toContain('New Deck')
  })

  test('emits press when the tappable is tapped', async () => {
    const new_deck_card = NewDeckCard.mount({ shallow: true, stubs })
    await new_deck_card.root.trigger('click')
    expect(new_deck_card.emitted('press')).toBeTruthy()
    expect(new_deck_card.emitted('press')).toHaveLength(1)
  })

  describe('disabled prop', () => {
    test('does not emit press when tapped while disabled', async () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, props: { disabled: true }, stubs })
      await new_deck_card.root.trigger('click')
      expect(new_deck_card.emitted('press')).toBeFalsy()
    })

    test('still emits press when tapped and not disabled', async () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, props: { disabled: false }, stubs })
      await new_deck_card.root.trigger('click')
      expect(new_deck_card.emitted('press')).toHaveLength(1)
    })
  })

  describe('loading prop', () => {
    test('does not apply the disabled visual classes by default', () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, stubs })
      const root = new_deck_card.root
      expect(root.classes()).not.toContain('opacity-disabled')
      expect(root.classes()).not.toContain('pointer-events-none')
    })

    test('applies opacity and pointer-events-none classes while loading', () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, props: { loading: true }, stubs })
      const root = new_deck_card.root
      expect(root.classes()).toContain('opacity-disabled')
      expect(root.classes()).toContain('pointer-events-none')
    })
  })

  describe('disabled prop', () => {
    test('does not emit press when tapped while disabled', async () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, props: { disabled: true }, stubs })
      await new_deck_card.root.trigger('click')
      expect(new_deck_card.emitted('press')).toBeFalsy()
    })

    test('still emits press when tapped and not disabled', async () => {
      const new_deck_card = NewDeckCard.mount({ shallow: true, props: { disabled: false }, stubs })
      await new_deck_card.root.trigger('click')
      expect(new_deck_card.emitted('press')).toBeTruthy()
    })
  })
})
