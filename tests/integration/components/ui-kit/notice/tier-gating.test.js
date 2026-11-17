import '@/styles/main.css' // required so the backdrop-filter assertion below reads a real value instead of passing vacuously

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, useAttrs } from 'vue'
import { createTestingPinia } from '@pinia/testing'

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn() }))
vi.mock('@/composables/ui/gestures', () => ({ useGestures: () => ({ register: vi.fn() }) }))
vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))
vi.mock('@/stores/motion', () => ({ useMotionStore: () => ({ factors: { duration: 1 } }) }))
vi.mock('gsap', () => ({
  gsap: {
    set: vi.fn(),
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    fromTo: vi.fn((_el, _from, opts) => opts?.onComplete?.()),
    isTweening: vi.fn(() => false),
    timeline: () => {
      const state = { onComplete: null }
      const tl = {
        to: () => tl,
        fromTo: () => tl,
        call: (fn) => {
          fn?.()
          return tl
        },
        eventCallback: (_name, cb) => {
          state.onComplete = cb
          return tl
        },
        play: () => {
          state.onComplete?.()
          return tl
        },
        progress: () => tl,
        kill: () => tl
      }
      return tl
    }
  }
}))

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup() {
    return () => h('div', { 'data-testid': 'ui-icon-stub' })
  }
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_props, { emit, slots }) {
    const attrs = useAttrs()
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

import NoticePanel from '@/components/ui-kit/notice/panel.vue'
import OverlayHost from '@/overlay/host.vue'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

function makeNotice(overrides = {}) {
  return {
    id: '1',
    message: 'Hello',
    state: 'info',
    delay: 2000,
    closable: true,
    backdrop: true,
    ...overrides
  }
}

const mounted = []

async function mountPanel(notice) {
  const Root = defineComponent({
    setup() {
      return () => [h(OverlayHost), h(NoticePanel, { notice })]
    }
  })
  const wrapper = mount(Root, {
    attachTo: document.body,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
      stubs: { UiIcon: UiIconStub, UiButton: UiButtonStub, Transition: false, transition: false }
    }
  })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('NoticePanel tier gating (data-motion)', () => {
  beforeEach(() => {
    mountOverlayLayers()
  })

  afterEach(() => {
    document.documentElement.removeAttribute('data-motion')
    while (mounted.length > 0) mounted.pop().unmount()
    removeOverlayLayers()
  })

  test.each(['lean', 'minimal'])(
    'data-motion="%s": the backdrop dims without blurring',
    async (tier) => {
      document.documentElement.setAttribute('data-motion', tier)
      await mountPanel(makeNotice({ backdrop: true }))

      const style = getComputedStyle(document.querySelector('[data-testid="overlay-backdrop"]'))
      expect(style.backdropFilter).toBe('none')
      expect(style.backgroundColor).toBe('oklab(0 0 0 / 0.1)')
    }
  )

  test('data-motion="full": the backdrop dims and blurs', async () => {
    document.documentElement.setAttribute('data-motion', 'full')
    await mountPanel(makeNotice({ backdrop: true }))

    const style = getComputedStyle(document.querySelector('[data-testid="overlay-backdrop"]'))
    expect(style.backdropFilter).toBe('blur(4px)')
    expect(style.backgroundColor).toBe('oklab(0 0 0 / 0.1)')
  })
})
