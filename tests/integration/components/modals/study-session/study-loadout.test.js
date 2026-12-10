import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { presentationOf } from '@/components/items'
import { StudyLoadout } from '@tests/support/views/study-session/sections/study-loadout/study-loadout.js'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function mountLoadout({ session_loadout = [], arrival_preview = null } = {}) {
  mockSessionContext({ view: { session_loadout, arrival_preview } })

  const wrapper = StudyLoadout.mount()
  mounted.push(wrapper)

  return wrapper
}

describe('StudyLoadout', () => {
  test('labels the row as the loadout', () => {
    const wrapper = mountLoadout()

    expect(wrapper.attr('role')).toBe('group')
    expect(wrapper.attr('aria-label')).toBe('Loadout')
  })

  test('shows one card per loadout key, in slot order, with its presentation', () => {
    const session_loadout = ['beginners_luck', 'steady_hand']
    const wrapper = mountLoadout({ session_loadout })

    expect(wrapper.cards.map((card) => card.attributes('data-key'))).toEqual(session_loadout)

    session_loadout.forEach((key, index) => {
      const { palette, division } = presentationOf(key)
      const card = wrapper.card(index)

      expect(card.attr('data-ink')).toBe(palette)
      expect(card.attr('data-division')).toBe(division)
    })
  })

  test('marks each card as a slot the deal-in rises', () => {
    const wrapper = mountLoadout({ session_loadout: ['beginners_luck'] })

    expect(wrapper.cards[0].attributes('data-study-slot')).toBeDefined()
  })

  test("names each card for screen readers by its shop item's name", () => {
    const wrapper = mountLoadout({ session_loadout: ['beginners_luck'] })

    expect(wrapper.cards[0].text()).toContain("Beginner's Luck")
  })

  test("labels each slot's hidden floater with the Fortune it raises", () => {
    const wrapper = mountLoadout({
      session_loadout: ['beginners_luck', 'steady_hand'],
      arrival_preview: { card_id: 1, points: 4, firings: [{ key: 'steady_hand', fortune: 0.1 }] }
    })
    const [quiet, firing] = wrapper.floaters

    expect(firing.text()).toBe('+0.1')
    expect(firing.attributes('aria-hidden')).toBe('true')
    expect(wrapper.floater_mark(1).attributes('data-palette')).toBe('purple')
    expect(quiet.text()).toBe('+0')
  })
})
