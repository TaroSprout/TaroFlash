import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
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

import CommunityCallout from '@/views/welcome/section-features/community-callout.vue'
import { slotStub } from '@tests/helpers/slot-stub'

// ── Mount helper ───────────────────────────────────────────────────────────────

function mountCallout({ seeRoadmap = vi.fn() } = {}) {
  return shallowMount(CommunityCallout, {
    props: { seeRoadmap },
    global: {
      stubs: {
        UiWobbleBox: UiWobbleBoxStub,
        UiButton: UiButtonStub,
        UiImage: UiImageStub
      }
    }
  })
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('CommunityCallout', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the root container', () => {
    const wrapper = mountCallout()
    expect(wrapper.find('[data-testid="community-callout"]').exists()).toBe(true)
  })

  test('renders the copy section', () => {
    const wrapper = mountCallout()
    expect(wrapper.find('[data-testid="community-callout__copy"]').exists()).toBe(true)
  })

  test('renders the text block', () => {
    const wrapper = mountCallout()
    expect(wrapper.find('[data-testid="community-callout__text"]').exists()).toBe(true)
  })

  // ── seeRoadmap prop forwarding ────────────────────────────────

  // roadmap link exists
  test('renders the roadmap link button', () => {
    const wrapper = mountCallout()
    expect(wrapper.find('[data-testid="community-callout__roadmap-link"]').exists()).toBe(true)
  })

  // pressing the roadmap link calls seeRoadmap
  test('pressing the roadmap link calls the seeRoadmap prop', async () => {
    const seeRoadmap = vi.fn()
    const wrapper = mountCallout({ seeRoadmap })

    await wrapper.find('[data-testid="community-callout__roadmap-link"]').trigger('click')

    expect(seeRoadmap).toHaveBeenCalledTimes(1)
  })

  test('seeRoadmap is not called until the link is pressed', () => {
    const seeRoadmap = vi.fn()
    mountCallout({ seeRoadmap })
    expect(seeRoadmap).not.toHaveBeenCalled()
  })

  test('different seeRoadmap callbacks are each invoked independently', async () => {
    const first = vi.fn()
    const second = vi.fn()

    const w1 = mountCallout({ seeRoadmap: first })
    const w2 = mountCallout({ seeRoadmap: second })

    await w1.find('[data-testid="community-callout__roadmap-link"]').trigger('click')

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })
})
