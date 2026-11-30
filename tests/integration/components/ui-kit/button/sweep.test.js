import { describe, test, expect } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import ButtonSweep from '@/components/ui-kit/button/sweep.vue'

const REVEAL = 'group-hover/btn:block'

function mountSweep(props = {}) {
  return shallowMount(ButtonSweep, { props: { variant: 'solid', ...props } })
}

describe('ButtonSweep', () => {
  test('stays hidden with no loading icon at rest', () => {
    const wrapper = mountSweep()

    expect(wrapper.classes()).toContain('hidden')
    expect(wrapper.find('[src="loading-dots"]').exists()).toBe(false)
  })

  test('shows the loading icon over an accent fill while loading', () => {
    const wrapper = mountSweep({ loading: true })

    expect(wrapper.classes()).not.toContain('hidden')
    expect(wrapper.classes()).toContain('bg-(--color-accent)')
    expect(wrapper.find('[src="loading-dots"]').exists()).toBe(true)
  })

  test('fills a loading neutral button with the raised role', () => {
    const wrapper = mountSweep({ loading: true, neutral: true })

    expect(wrapper.classes()).toContain('bg-(--color-raised)')
    expect(wrapper.classes()).not.toContain('bg-(--color-accent)')
  })

  test('reveals on hover for ghost regardless of fancyHover', () => {
    expect(mountSweep({ variant: 'ghost' }).classes()).toContain(REVEAL)
    expect(mountSweep({ variant: 'solid' }).classes()).not.toContain(REVEAL)
    expect(mountSweep({ variant: 'solid', fancyHover: true }).classes()).toContain(REVEAL)
  })

  test('never reveals while disabled', () => {
    const wrapper = mountSweep({ variant: 'ghost', disabled: true })

    expect(wrapper.classes()).not.toContain(REVEAL)
  })

  test('sweeps the raised pattern for neutral and the accent for inverted', () => {
    expect(mountSweep({ neutral: true }).classes()).toContain(
      'bgx-color-[var(--color-raised-pattern)]'
    )
    expect(mountSweep({ inverted: true }).classes()).toContain('bgx-color-[var(--color-accent)]')
  })
})
