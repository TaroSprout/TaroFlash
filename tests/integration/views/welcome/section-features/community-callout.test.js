import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

// ── Stubs ──────────────────────────────────────────────────────────────────────

// Stub UiWobbleBox — forwards attrs (including data-testid) to a div and renders slot.
const UiWobbleBoxStub = defineComponent({
  name: 'UiWobbleBox',
  inheritAttrs: false,
  setup(_props, { slots }) {
    const attrs = useAttrs()
    return () => h('div', attrs, slots.default?.())
  }
})

// Stub UiButton to expose the @press handler via a data-testid button element.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  props: ['inverted', 'size', 'iconLeft', 'sfx'],
  emits: ['press'],
  setup(_props, { slots, emit }) {
    return () =>
      h(
        'button',
        {
          'data-testid': 'ui-button',
          onClick: () => emit('press')
        },
        slots.default?.()
      )
  }
})

// Stub UiImage so it doesn't try to load real assets.
const UiImageStub = defineComponent({
  name: 'UiImage',
  props: ['src', 'size'],
  setup: () => slotStub('community-callout__image', undefined, 'img')
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { CommunityCallout } from '@tests/support/views/welcome/sections/section-features/community-callout/community-callout'
import { slotStub } from '@tests/helpers/slot-stub'

const options = {
  shallow: true,
  global: {
    stubs: {
      UiWobbleBox: UiWobbleBoxStub,
      UiButton: UiButtonStub,
      UiImage: UiImageStub
    }
  }
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('CommunityCallout', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the root container', () => {
    const callout = CommunityCallout.mount({ ...options, props: { seeRoadmap: vi.fn() } })
    expect(callout.exists).toBe(true)
  })

  test('renders the copy section', () => {
    const callout = CommunityCallout.mount({ ...options, props: { seeRoadmap: vi.fn() } })
    expect(callout.copy.exists()).toBe(true)
  })

  test('renders the text block', () => {
    const callout = CommunityCallout.mount({ ...options, props: { seeRoadmap: vi.fn() } })
    expect(callout.text_block.exists()).toBe(true)
  })

  // ── seeRoadmap prop forwarding ────────────────────────────────

  // roadmap link exists
  test('renders the roadmap link button', () => {
    const callout = CommunityCallout.mount({ ...options, props: { seeRoadmap: vi.fn() } })
    expect(callout.roadmap_link.exists()).toBe(true)
  })

  // pressing the roadmap link calls seeRoadmap
  test('pressing the roadmap link calls the seeRoadmap prop', async () => {
    const seeRoadmap = vi.fn()
    const callout = CommunityCallout.mount({ ...options, props: { seeRoadmap } })

    await callout.roadmap_link.trigger('click')

    expect(seeRoadmap).toHaveBeenCalledTimes(1)
  })

  test('seeRoadmap is not called until the link is pressed', () => {
    const seeRoadmap = vi.fn()
    CommunityCallout.mount({ ...options, props: { seeRoadmap } })
    expect(seeRoadmap).not.toHaveBeenCalled()
  })

  test('different seeRoadmap callbacks are each invoked independently', async () => {
    const first = vi.fn()
    const second = vi.fn()

    const w1 = CommunityCallout.mount({ ...options, props: { seeRoadmap: first } })
    CommunityCallout.mount({ ...options, props: { seeRoadmap: second } })

    await w1.roadmap_link.trigger('click')

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })
})
