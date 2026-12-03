import { describe, test, expect, vi } from 'vite-plus/test'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const { DashboardSkeletonStub, DeckSkeletonStub, ReaderSkeletonStub } = await vi.hoisted(
  async () => {
    const { defineComponent } = await import('vue')
    const { slotStub } = await import('@tests/helpers/slot-stub')
    return {
      DashboardSkeletonStub: defineComponent({
        name: 'DashboardSkeleton',
        setup: () => slotStub('dashboard-skeleton')
      }),
      DeckSkeletonStub: defineComponent({
        name: 'DeckSkeleton',
        setup: () => slotStub('deck-skeleton')
      }),
      ReaderSkeletonStub: defineComponent({
        name: 'ReaderSkeleton',
        setup: () => slotStub('reader-skeleton')
      })
    }
  }
)

vi.mock('@/views/dashboard', () => ({ Skeleton: DashboardSkeletonStub }))
vi.mock('@/views/deck', () => ({ Skeleton: DeckSkeletonStub }))
vi.mock('@/views/reader', () => ({ Skeleton: ReaderSkeletonStub }))

// ── Imports ───────────────────────────────────────────────────────────────────

import { RouteSkeleton } from '@tests/support/views/app-shell/sections/route-skeleton/route-skeleton.js'

const stubs = {
  DashboardSkeleton: DashboardSkeletonStub,
  DeckSkeleton: DeckSkeletonStub,
  ReaderSkeleton: ReaderSkeletonStub
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('RouteSkeleton', () => {
  test('renders DashboardSkeleton when name is "dashboard"', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: 'dashboard' },
      stubs,
      shallow: true
    })
    expect(wrapper.dashboard_skeleton.exists()).toBe(true)
    expect(wrapper.deck_skeleton.exists()).toBe(false)
  })

  test('renders DeckSkeleton when name is "deck"', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: 'deck' },
      stubs,
      shallow: true
    })
    expect(wrapper.deck_skeleton.exists()).toBe(true)
    expect(wrapper.dashboard_skeleton.exists()).toBe(false)
  })

  test('renders ReaderSkeleton when name is "lesson"', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: 'lesson' },
      stubs,
      shallow: true
    })
    expect(wrapper.reader_skeleton.exists()).toBe(true)
    expect(wrapper.deck_skeleton.exists()).toBe(false)
  })

  test('renders generic pulse div when name does not match a known route', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: 'unknown-route' },
      stubs,
      shallow: true
    })
    expect(wrapper.fallback.exists()).toBe(true)
    expect(wrapper.dashboard_skeleton.exists()).toBe(false)
    expect(wrapper.deck_skeleton.exists()).toBe(false)
  })

  test('renders generic pulse div when name is null', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: null },
      stubs,
      shallow: true
    })
    expect(wrapper.fallback.exists()).toBe(true)
  })

  test('renders generic pulse div when name is undefined', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: undefined },
      stubs,
      shallow: true
    })
    expect(wrapper.fallback.exists()).toBe(true)
  })

  test('the fallback div carries neither animate-pulse nor shimmer', () => {
    const wrapper = RouteSkeleton.mount({
      props: { name: 'unknown-route' },
      stubs,
      shallow: true
    })
    const fallback = wrapper.fallback
    expect(fallback.classes()).not.toContain('animate-pulse')
    expect(fallback.classes()).not.toContain('shimmer')
  })
})
