import { describe, test, expect } from 'vite-plus/test'
import { Burst } from '@tests/support/components/ui-kit/burst/burst'

function mountBurst(props = {}) {
  return Burst.mount({ shallow: true, props })
}

describe('UiBurst', () => {
  test('renders a burst root', () => {
    const wrapper = mountBurst()
    expect(wrapper.exists).toBe(true)
  })

  test('renders 8 spokes by default', () => {
    const wrapper = mountBurst()
    expect(wrapper.spokes).toHaveLength(8)
  })

  test('applies the size modifier class', () => {
    const wrapper = mountBurst({ size: 'lg' })
    expect(wrapper.classes()).toContain('burst--lg')
  })

  test('defaults to base size when no size prop is passed', () => {
    const wrapper = mountBurst()
    expect(wrapper.classes()).toContain('burst--base')
  })

  test('sets --burst-dur from the duration prop', () => {
    const wrapper = mountBurst({ duration: 420 })
    expect(wrapper.attr('style')).toContain('--burst-dur: 420ms')
  })

  test('sets --burst-dot-size from the width prop when provided', () => {
    const wrapper = mountBurst({ width: 4 })
    expect(wrapper.attr('style')).toContain('--burst-dot-size: 4px')
  })

  test('omits --burst-dot-size when width is not provided', () => {
    const wrapper = mountBurst()
    expect(wrapper.attr('style') ?? '').not.toContain('--burst-dot-size')
  })

  test('emits done on animationend', async () => {
    const wrapper = mountBurst()
    await wrapper.trigger('animationend')
    expect(wrapper.emitted('done')).toBeTruthy()
  })
})
