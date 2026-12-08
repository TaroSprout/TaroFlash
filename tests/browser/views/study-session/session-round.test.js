import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { SessionRound } from '@tests/support/views/study-session/sections/session-round/session-round.js'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: true })
}))

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function mount({ round_target = 1234.9 } = {}) {
  mockSessionContext({ view: { round_target } })

  const wrapper = SessionRound.mount({ attachTo: document.body })
  mounted.push(wrapper)
  return wrapper
}

function centreOf(element) {
  const { left, width } = element.getBoundingClientRect()

  return left + width / 2
}

function lineShown(wrapper) {
  return wrapper.line.element.style.opacity === '1'
}

describe('SessionRound', () => {
  test('lays out the path as two finished rounds, the current round, then a locked round', () => {
    const wrapper = mount()

    expect(wrapper.stop_kinds).toEqual(['finished', 'finished', 'current', 'locked'])
  })

  test('every card shows the placeholder face, with a check only on finished rounds', () => {
    const wrapper = mount()
    const checks = [0, 1, 2, 3].map((index) => wrapper.card(index).check.exists())

    expect(wrapper.card(3).numeral.text()).toBe('I')
    expect(wrapper.card(3).name.text()).toBe('Round One')
    expect(checks).toEqual([true, true, false, false])
  })

  test('centres the current round on mount and shows its floored target', async () => {
    const wrapper = mount()

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    expect(centreOf(wrapper.stops[2].element)).toBeCloseTo(centreOf(wrapper.path.element), 0)
    expect(wrapper.line_content.label.text()).toBe('Score at least')
    expect(wrapper.line_content.value.text()).toBe('1,234')
  })

  test("keeps the line's label hidden and shows no value while the session has no target", async () => {
    const wrapper = mount({ round_target: null })

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    expect(wrapper.line_content.value.exists()).toBe(false)
    expect(wrapper.line_content.label.classes()).toContain('invisible')
  })

  test('tapping a finished round centres it and shows its score against its target', async () => {
    const wrapper = mount()

    await wrapper.stops[0].trigger('click')

    await vi.waitFor(() =>
      expect(wrapper.line_content.value.exists() && wrapper.line_content.value.text()).toBe(
        '1,340 / 1,200'
      )
    )
    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
    expect(wrapper.line_content.label.classes()).toContain('invisible')
  })

  test('tapping the locked round shows only a lock', async () => {
    const wrapper = mount()

    await wrapper.stops[3].trigger('click')

    await vi.waitFor(() => expect(wrapper.line_content.lock.exists()).toBe(true))
    expect(wrapper.line_content.label.classes()).toContain('invisible')
    expect(wrapper.line_content.value.exists()).toBe(false)
  })

  test('keeps the line the same height whichever round is centred', async () => {
    const wrapper = mount()

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
    const current_height = wrapper.line.element.offsetHeight

    await wrapper.stops[0].trigger('click')
    await vi.waitFor(() => expect(wrapper.line_content.value.text()).toBe('1,340 / 1,200'))

    expect(wrapper.line.element.offsetHeight).toBe(current_height)
  })

  test('scrolling away from the centred round hides the line', async () => {
    const wrapper = mount()
    const path = wrapper.path.element

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    Object.defineProperty(path, 'scrollLeft', { configurable: true, get: () => 0 })
    path.dispatchEvent(new Event('scroll'))

    await vi.waitFor(() => expect(wrapper.line.element.style.opacity).toBe('0'))
  })
})
