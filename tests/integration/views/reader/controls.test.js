import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

import Controls from '@/views/reader/controls.vue'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup(props) {
    return () => h('span', { 'data-testid': 'ui-icon', 'data-src': props.src })
  }
})

const ScrubberStub = defineComponent({
  name: 'Scrubber',
  props: ['player', 'layout'],
  setup(props) {
    return () => h('div', { 'data-testid': 'scrubber-stub', 'data-layout': props.layout })
  }
})

const OverlayLayerStub = defineComponent({
  name: 'OverlayLayer',
  props: ['open', 'weight', 'placement', 'opener'],
  emits: ['close'],
  setup(props, { slots }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'layer-stub',
          'data-open': String(props.open),
          'data-weight': props.weight
        },
        props.open ? slots.default?.() : null
      )
  }
})

function makePlayer(overrides = {}) {
  return {
    current_time: ref(0),
    duration: ref(120),
    is_playing: ref(false),
    play: vi.fn(),
    pause: vi.fn(),
    skip: vi.fn(),
    ...overrides
  }
}

function mountControls(props = {}, screen = 'lg') {
  const layout = computed(() =>
    readerLayout({ width: 1000, height: 800, screen, text_size: 'medium' })
  )

  return shallowMount(Controls, {
    props: { player: makePlayer(), ...props },
    global: {
      provide: { [readerLayoutKey]: layout },
      stubs: { UiIcon: UiIconStub, Scrubber: ScrubberStub, OverlayLayer: OverlayLayerStub }
    }
  })
}

describe('Controls', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
  })

  test('renders the transport controls and the scrubber', () => {
    const wrapper = mountControls()

    expect(wrapper.find('[data-testid="paged-controls__toggle"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="paged-controls__skip-forward"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="paged-controls__skip-back"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="paged-controls__settings"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="scrubber-stub"]').attributes('data-layout')).toBe('inline')
  })

  describe('fires on pointerup, not click', () => {
    test('a click on toggle does nothing', async () => {
      const player = makePlayer({ is_playing: ref(false) })
      const wrapper = mountControls({ player })

      await wrapper.find('[data-testid="paged-controls__toggle"]').trigger('click')

      expect(player.play).not.toHaveBeenCalled()
    })

    test('toggle calls player.play() on pointerup when paused, and emits ui.press', async () => {
      const player = makePlayer({ is_playing: ref(false) })
      const wrapper = mountControls({ player })

      await wrapper.find('[data-testid="paged-controls__toggle"]').trigger('pointerup')

      expect(player.play).toHaveBeenCalledOnce()
      expect(player.pause).not.toHaveBeenCalled()
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
    })

    test('toggle calls player.pause() on pointerup when playing, and emits dialog.open', async () => {
      const player = makePlayer({ is_playing: ref(true) })
      const wrapper = mountControls({ player })

      await wrapper.find('[data-testid="paged-controls__toggle"]').trigger('pointerup')

      expect(player.pause).toHaveBeenCalledOnce()
      expect(player.play).not.toHaveBeenCalled()
      expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open')
    })

    test('skip-forward calls player.skip(10) on pointerup, not click', async () => {
      const player = makePlayer()
      const wrapper = mountControls({ player })

      await wrapper.find('[data-testid="paged-controls__skip-forward"]').trigger('click')
      expect(player.skip).not.toHaveBeenCalled()

      await wrapper.find('[data-testid="paged-controls__skip-forward"]').trigger('pointerup')
      expect(player.skip).toHaveBeenCalledWith(10)
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
    })

    test('skip-back calls player.skip(-10) on pointerup', async () => {
      const player = makePlayer()
      const wrapper = mountControls({ player })

      await wrapper.find('[data-testid="paged-controls__skip-back"]').trigger('pointerup')

      expect(player.skip).toHaveBeenCalledWith(-10)
    })

    test('settings button emits open-settings on pointerup, not click', async () => {
      const wrapper = mountControls()

      await wrapper.find('[data-testid="paged-controls__settings"]').trigger('click')
      expect(wrapper.emitted('open-settings')).toBeUndefined()

      await wrapper.find('[data-testid="paged-controls__settings"]').trigger('pointerup')
      expect(wrapper.emitted('open-settings')).toHaveLength(1)
    })
  })

  describe('settings', () => {
    test('the settings button closes them when they are open', async () => {
      const wrapper = mountControls({ settingsOpen: true })

      await wrapper.find('[data-testid="paged-controls__settings"]').trigger('pointerup')

      expect(wrapper.emitted('close-settings')).toHaveLength(1)
      expect(wrapper.emitted('open-settings')).toBeUndefined()
    })

    test('on desktop open settings show in the popover', () => {
      const wrapper = mountControls({ settingsOpen: true })

      expect(wrapper.find('[data-testid="layer-stub"]').attributes('data-open')).toBe('true')
    })

    test('the settings layer is light and anchored below-or-above the settings button', () => {
      const wrapper = mountControls({ settingsOpen: true })

      const layer = wrapper.findComponent(OverlayLayerStub)
      expect(layer.props('weight')).toBe('light')
      expect(layer.props('placement').side).toBe('top')
      expect(layer.props('placement').fallback_placements).toEqual(['top', 'bottom'])
      expect(layer.props('opener')()).toBe(
        wrapper.find('[data-testid="paged-controls__settings"]').element
      )
    })

    test('a close from the layer emits close-settings', async () => {
      const wrapper = mountControls({ settingsOpen: true })

      wrapper.findComponent(OverlayLayerStub).vm.$emit('close', 'outside')

      expect(wrapper.emitted('close-settings')).toHaveLength(1)
    })

    test('on a phone layout the popover stays shut, leaving the settings to the sheet', () => {
      const wrapper = mountControls({ settingsOpen: true }, 'base')

      expect(wrapper.find('[data-testid="layer-stub"]').attributes('data-open')).toBe('false')
    })

    test('outside a reader it reads as a phone and leaves the settings to the sheet', () => {
      const wrapper = shallowMount(Controls, {
        props: { player: makePlayer(), settingsOpen: true },
        global: {
          stubs: { UiIcon: UiIconStub, Scrubber: ScrubberStub, OverlayLayer: OverlayLayerStub }
        }
      })

      expect(wrapper.find('[data-testid="layer-stub"]').attributes('data-open')).toBe('false')
    })
  })

  describe('inside a reader', () => {
    function mountInReader(screen, height = 800) {
      const layout = computed(() =>
        readerLayout({ width: 1000, height, screen, text_size: 'medium' })
      )
      return shallowMount(Controls, {
        props: { player: makePlayer(), settingsOpen: true },
        global: {
          provide: { [readerLayoutKey]: layout },
          stubs: { UiIcon: UiIconStub, Scrubber: ScrubberStub, OverlayLayer: OverlayLayerStub }
        }
      })
    }

    test("follows the reader's layout mode: a desktop layout opens the popover", () => {
      const wrapper = mountInReader('lg')

      expect(wrapper.find('[data-testid="layer-stub"]').attributes('data-open')).toBe('true')
    })

    test('closes its gaps in the compact layout', () => {
      expect(mountInReader('md', 500).find('[data-testid="paged-controls"]').classes()).toContain(
        'gap-3'
      )
      expect(mountInReader('md').find('[data-testid="paged-controls"]').classes()).toContain(
        'gap-4'
      )
    })

    test('a phone layout leaves the settings to the sheet', () => {
      const wrapper = mountInReader('sm')

      expect(wrapper.find('[data-testid="layer-stub"]').attributes('data-open')).toBe('false')
    })
  })
})
