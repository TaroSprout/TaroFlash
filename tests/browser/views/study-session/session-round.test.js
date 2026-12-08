import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { SessionRound } from '@tests/support/views/study-session/sections/session-round/session-round.js'
import {
  mockSessionContext,
  sessionDispatch as mockDispatch
} from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function mount(Section, { round_target = 1234.9, loadout } = {}) {
  mockSessionContext({ view: { round_target } })
  mockDispatch.mockClear()

  const wrapper = Section.mount({ props: { loadout }, attachTo: document.body })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionRound', () => {
  test('shows the round card and the floored target', () => {
    const wrapper = mount(SessionRound)

    expect(wrapper.card.numeral.text()).toBe('I')
    expect(wrapper.card.name.text()).toBe('Round One')
    expect(wrapper.target_label.text()).toBe('Target')
    expect(wrapper.target_value.text()).toBe('1,234')
  })

  test('hides the target until the session has one', () => {
    expect(mount(SessionRound, { round_target: null }).target.exists()).toBe(false)
  })
})
