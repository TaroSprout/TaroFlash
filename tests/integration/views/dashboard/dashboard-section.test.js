import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { DashboardSection } from '@tests/support/views/dashboard/sections/dashboard-section/dashboard-section.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { slotStub } from '@tests/helpers/slot-stub'

function mountSection(props, slots) {
  return DashboardSection.mount({ shallow: true, props, slots })
}

describe('DashboardSection — label', () => {
  test('renders the label prop text', () => {
    const wrapper = mountSection({ label: 'Due Decks' })
    expect(wrapper.label.text()).toBe('Due Decks')
  })
})

describe('DashboardSection — default slot', () => {
  test('renders default slot content inside the content area', () => {
    const wrapper = mountSection(
      { label: 'All Decks' },
      { default: slotStub('stub-content', 'content') }
    )
    expect(SlotProbe.in(wrapper.content, 'stub-content').exists).toBe(true)
  })
})

describe('DashboardSection — loading prop', () => {
  test('uses the flat loading color class when loading is true', () => {
    const wrapper = mountSection({ label: 'All Decks', loading: true })
    const label = wrapper.label
    expect(label.classes()).toEqual(expect.arrayContaining(['text-skeleton']))
    expect(label.classes()).not.toEqual(expect.arrayContaining(['text-ink']))
  })

  test('uses the default heading color classes when loading is false', () => {
    const wrapper = mountSection({ label: 'All Decks', loading: false })
    const label = wrapper.label
    expect(label.classes()).toEqual(expect.arrayContaining(['text-ink']))
  })

  test('omitting the loading prop preserves the original non-loading appearance', () => {
    const wrapper = mountSection({ label: 'All Decks' })
    const label = wrapper.label
    expect(label.classes()).toEqual(expect.arrayContaining(['text-ink']))
  })
})

describe('DashboardSection — subheader slot', () => {
  test('does not render the subheader wrapper when the subheader slot is not provided', () => {
    const wrapper = mountSection({ label: 'All Decks' })
    expect(wrapper.subheader.exists()).toBe(false)
  })

  test('renders the subheader wrapper with slot content when the subheader slot is provided', () => {
    const wrapper = mountSection(
      { label: 'All Decks' },
      { subheader: slotStub('stub-subheader', 'filters') }
    )
    const subheader = wrapper.subheader
    expect(subheader.exists()).toBe(true)
    expect(SlotProbe.in(subheader, 'stub-subheader').exists).toBe(true)
  })
})
