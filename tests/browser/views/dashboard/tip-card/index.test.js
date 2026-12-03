import '@/styles/main.css'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, to) => to?.onComplete?.()),
    to: vi.fn((_el, opts) => opts?.onComplete?.())
  }
}))

import { DashboardTipCard } from '@tests/support/views/dashboard/sections/tip-card/tip-card.js'
import { TIPS } from '@/utils/tips/catalog'
import { attachHost } from '@tests/helpers/mount-in-host'

let wrapper
let host

function mountInContent(content_width) {
  host = attachHost({
    host_style: `width: ${content_width}px`,
    host_data: { layoutMode: 'side-dock', column: 'content' }
  })
  wrapper = DashboardTipCard.mount({ attachTo: host })
}

beforeEach(() => {
  vi.spyOn(Math, 'random')
})

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
  wrapper = undefined
  host = undefined
  Math.random.mockRestore()
})

describe('DashboardTipCard', () => {
  test('is hidden one pixel below content-msm', () => {
    mountInContent(719)
    expect(getComputedStyle(wrapper.root.element).display).toBe('none')
  })

  test('is shown as a flex column at content-msm', () => {
    mountInContent(720)
    const style = getComputedStyle(wrapper.root.element)
    expect(style.display).toBe('flex')
    expect(style.flexDirection).toBe('column')
  })

  test('renders the title and body for the tip useTipRotation currently points to (not hardcoded to TIPS[0])', () => {
    // Force a non-first tip so the assertion only passes if the component
    // reads the live tip from the composable rather than TIPS[0].
    Math.random.mockReturnValue(0.9)
    const expected_index = Math.floor(0.9 * TIPS.length)
    const expected_tip = TIPS[expected_index]

    const wrapper = DashboardTipCard.mount({ shallow: true })

    expect(wrapper.title.text()).toBe(wrapper.mounted().vm.$t(expected_tip.title_key))
    expect(wrapper.body.text()).toBe(wrapper.mounted().vm.$t(expected_tip.body_key))
    expect(expected_index).not.toBe(0)
  })

  test('renders the title and body matching the first tip when the composable points to index 0', () => {
    Math.random.mockReturnValue(0)
    const expected_tip = TIPS[0]

    const wrapper = DashboardTipCard.mount({ shallow: true })

    expect(wrapper.title.text()).toBe(wrapper.mounted().vm.$t(expected_tip.title_key))
    expect(wrapper.body.text()).toBe(wrapper.mounted().vm.$t(expected_tip.body_key))
  })

  test('passes the translated tape-label to the tape component', () => {
    Math.random.mockReturnValue(0)
    const wrapper = DashboardTipCard.mount({ shallow: true })
    const tape = wrapper.tape
    expect(tape.props('label')).toBe(wrapper.mounted().vm.$t('dashboard.tip-card.tape-label'))
  })

  test('stamps the constant data-station="float"', () => {
    Math.random.mockReturnValue(0)
    const wrapper = DashboardTipCard.mount({ shallow: true })
    expect(wrapper.root.attributes('data-station')).toBe('float')
  })
})
