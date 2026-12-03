import '@/styles/main.css'
import { describe, test, expect, afterEach, beforeEach } from 'vite-plus/test'
import { defineComponent } from 'vue'
import { DashboardSkeleton } from '@tests/support/views/dashboard/sections/skeleton/skeleton.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { slotStub } from '@tests/helpers/slot-stub'

const DashboardActionsPanelSkeletonStub = defineComponent({
  name: 'DashboardActionsPanelSkeleton',
  setup: () => slotStub('actions-panel-skeleton-stub')
})

const ReviewInboxSkeletonStub = defineComponent({
  name: 'ReviewInboxSkeleton',
  setup: () => slotStub('review-inbox-skeleton-stub')
})

const DeckGridSkeletonStub = defineComponent({
  name: 'DeckGridSkeleton',
  setup: () => slotStub('deck-grid-skeleton-stub')
})

function mountSkeleton(overrides = {}) {
  return DashboardSkeleton.mount({
    ...overrides,
    global: {
      stubs: {
        DashboardActionsPanelSkeleton: DashboardActionsPanelSkeletonStub,
        ReviewInboxSkeleton: ReviewInboxSkeletonStub,
        DeckGridSkeleton: DeckGridSkeletonStub
      }
    }
  })
}

describe('DashboardSkeleton (views/dashboard/skeleton.vue)', () => {
  beforeEach(() => {
    document.documentElement.style.setProperty('--header-height', '64px')
  })

  afterEach(() => {
    document.documentElement.style.overflow = ''
    document.documentElement.style.removeProperty('--header-height')
  })

  test('sets document.documentElement.style.overflow to "hidden" on mount', () => {
    mountSkeleton()
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  test('clears document.documentElement.style.overflow to "" on unmount', () => {
    const wrapper = mountSkeleton()
    expect(document.documentElement.style.overflow).toBe('hidden')

    wrapper.unmount()
    expect(document.documentElement.style.overflow).toBe('')
  })

  test('renders the root with data-testid="dashboard-skeleton"', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('the root fills the viewport below the header and its gap', () => {
    const wrapper = mountSkeleton({ attachTo: document.body })
    const root = wrapper.root.element
    const min_height = Number.parseFloat(getComputedStyle(root).minHeight)

    expect(min_height).toBeCloseTo(window.innerHeight - 64 - 24, 0)
    wrapper.unmount()
  })

  test('renders no audio-reader-section element', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.audio_reader_section.root.exists()).toBe(false)
  })

  test('includes DashboardActionsPanelSkeleton and DashboardTipCardSkeleton in the left column', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.in(wrapper, 'actions-panel-skeleton-stub').exists).toBe(true)
    expect(wrapper.tip_card.root.exists()).toBe(true)
  })

  test('includes ReviewInboxSkeleton and DeckGridSkeleton in the right column', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.in(wrapper, 'review-inbox-skeleton-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'deck-grid-skeleton-stub').exists).toBe(true)
  })

  test('renders both dashboard-section headers in loading state', () => {
    const wrapper = mountSkeleton()
    const labels = wrapper.section_labels
    for (const label of labels) {
      expect(label.classes()).toEqual(expect.arrayContaining(['text-skeleton']))
    }
  })

  // Not a computed-style check: `@theme { --*: initial }` in src/styles/main.css
  // wipes Tailwind's default theme vars, so `animate-pulse` generates no
  // animation at all and `animationName` reads "none" whether the class is
  // present or not. The class itself is the only signal that bites here.
  test('the three sort-options placeholders no longer carry animate-pulse', () => {
    const wrapper = mountSkeleton()
    const items = wrapper.sort_options.items
    expect(items).toHaveLength(3)
    for (const item of items) {
      expect(item.classes()).not.toContain('animate-pulse')
    }
  })

  test('restores overflow after each mount/unmount cycle', () => {
    const a = mountSkeleton()
    expect(document.documentElement.style.overflow).toBe('hidden')
    a.unmount()
    expect(document.documentElement.style.overflow).toBe('')

    const b = mountSkeleton()
    expect(document.documentElement.style.overflow).toBe('hidden')
    b.unmount()
    expect(document.documentElement.style.overflow).toBe('')
  })
})
