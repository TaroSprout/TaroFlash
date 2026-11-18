import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const { DashboardSkeletonStub, DeckSkeletonStub, ReaderSkeletonStub } = await vi.hoisted(
  async () => {
    const { defineComponent, h } = await import('vue')
    return {
      DashboardSkeletonStub: defineComponent({
        name: 'DashboardSkeleton',
        setup: () => () => h('div', { 'data-testid': 'dashboard-skeleton' })
      }),
      DeckSkeletonStub: defineComponent({
        name: 'DeckSkeleton',
        setup: () => () => h('div', { 'data-testid': 'deck-skeleton' })
      }),
      ReaderSkeletonStub: defineComponent({
        name: 'ReaderSkeleton',
        setup: () => () => h('div', { 'data-testid': 'reader-skeleton' })
      })
    }
  }
)

vi.mock('@/views/dashboard', () => ({ Skeleton: DashboardSkeletonStub }))
vi.mock('@/views/deck', () => ({ Skeleton: DeckSkeletonStub }))
vi.mock('@/views/reader', () => ({ Skeleton: ReaderSkeletonStub }))

// ── Imports ───────────────────────────────────────────────────────────────────

import RouteSkeleton from '@/views/app-shell/route-skeleton.vue'

const stubs = {
  DashboardSkeleton: DashboardSkeletonStub,
  DeckSkeleton: DeckSkeletonStub,
  ReaderSkeleton: ReaderSkeletonStub
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('RouteSkeleton', () => {
  test('renders DashboardSkeleton when name is "dashboard"', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: 'dashboard' },
      global: { stubs }
    })
    expect(wrapper.findComponent(DashboardSkeletonStub).exists()).toBe(true)
    expect(wrapper.findComponent(DeckSkeletonStub).exists()).toBe(false)
  })

  test('renders DeckSkeleton when name is "deck"', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: 'deck' },
      global: { stubs }
    })
    expect(wrapper.findComponent(DeckSkeletonStub).exists()).toBe(true)
    expect(wrapper.findComponent(DashboardSkeletonStub).exists()).toBe(false)
  })

  test('renders ReaderSkeleton when name is "lesson"', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: 'lesson' },
      global: { stubs }
    })
    expect(wrapper.findComponent(ReaderSkeletonStub).exists()).toBe(true)
    expect(wrapper.findComponent(DeckSkeletonStub).exists()).toBe(false)
  })

  test('renders generic pulse div when name does not match a known route', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: 'unknown-route' },
      global: { stubs }
    })
    expect(wrapper.find('[data-testid="route-skeleton"]').exists()).toBe(true)
    expect(wrapper.findComponent(DashboardSkeletonStub).exists()).toBe(false)
    expect(wrapper.findComponent(DeckSkeletonStub).exists()).toBe(false)
  })

  test('renders generic pulse div when name is null', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: null },
      global: { stubs }
    })
    expect(wrapper.find('[data-testid="route-skeleton"]').exists()).toBe(true)
  })

  test('renders generic pulse div when name is undefined', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: undefined },
      global: { stubs }
    })
    expect(wrapper.find('[data-testid="route-skeleton"]').exists()).toBe(true)
  })

  test('the fallback div carries neither animate-pulse nor shimmer', () => {
    const wrapper = shallowMount(RouteSkeleton, {
      props: { name: 'unknown-route' },
      global: { stubs }
    })
    const fallback = wrapper.find('[data-testid="route-skeleton"]')
    expect(fallback.classes()).not.toContain('animate-pulse')
    expect(fallback.classes()).not.toContain('shimmer')
  })
})
