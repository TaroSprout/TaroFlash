import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref, useAttrs } from 'vue'

// Real refs, reset in beforeEach, so the composable state is isolated per test.
const { paragraph_density, text_size } = vi.hoisted(() => ({
  paragraph_density: {},
  text_size: {}
}))

vi.mock('@/views/reader/composables/reader-prefs', () => ({
  useReaderPrefs: () => ({ paragraph_density: paragraph_density.ref, text_size: text_size.ref })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_p, { slots, emit }) {
    const attrs = useAttrs()
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

const UiOptionGroupStub = defineComponent({
  name: 'UiOptionGroup',
  inheritAttrs: false,
  props: { options: { type: Array, default: () => [] }, value: { type: String, default: '' } },
  emits: ['update:value'],
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          'data-testid': attrs['data-testid'] ?? 'ui-option-group-stub',
          'data-value': props.value
        },
        [
          h('span', { 'data-testid': 'ui-option-group-value' }, props.value),
          ...props.options.map((option) =>
            h(
              'button',
              {
                key: option.value,
                'data-testid': `option-${option.value}`,
                'data-active': String(option.value === props.value),
                onClick: () => emit('update:value', option.value)
              },
              option.label
            )
          )
        ]
      )
  }
})

const UiSelectMenuStub = defineComponent({
  name: 'UiSelectMenu',
  inheritAttrs: false,
  props: { modelValue: { type: String, default: '' }, options: { type: Array, default: () => [] } },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          'data-testid': attrs['data-testid'] ?? 'ui-select-menu-stub',
          'data-value': props.modelValue
        },
        props.options.map((option) =>
          h(
            'button',
            {
              key: option.value,
              'data-testid': `speed-${option.value}`,
              onClick: () => emit('update:modelValue', option.value)
            },
            option.label
          )
        )
      )
  }
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

import ReaderSettings from '@/views/reader/reader-settings.vue'

function makePlayer(overrides = {}) {
  return {
    playback_rate: ref(1),
    setPlaybackRate: vi.fn(),
    ...overrides
  }
}

function mountSettings(props = {}) {
  return shallowMount(ReaderSettings, {
    props: { player: makePlayer(), ...props },
    global: {
      stubs: {
        UiButton: UiButtonStub,
        UiOptionGroup: UiOptionGroupStub,
        UiSelectMenu: UiSelectMenuStub
      }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ReaderSettings', () => {
  beforeEach(() => {
    paragraph_density.ref = ref('medium')
    text_size.ref = ref('medium')
  })

  describe('text-size option group', () => {
    test('renders the three size options', () => {
      const group = mountSettings().find('[data-testid="reader-settings__text-size"]')

      expect(group.find('[data-testid="option-small"]').exists()).toBe(true)
      expect(group.find('[data-testid="option-medium"]').exists()).toBe(true)
      expect(group.find('[data-testid="option-large"]').exists()).toBe(true)
    })

    test('reflects the current text_size preference', () => {
      text_size.ref.value = 'large'
      const wrapper = mountSettings()

      expect(
        wrapper
          .find('[data-testid="reader-settings__text-size"] [data-testid="ui-option-group-value"]')
          .text()
      ).toBe('large')
    })

    test('picking a size option writes text_size', async () => {
      const wrapper = mountSettings()

      await wrapper.find('[data-testid="option-small"]').trigger('click')

      expect(text_size.ref.value).toBe('small')
    })
  })

  describe('paragraph-density option group', () => {
    test('renders the three density options', () => {
      const wrapper = mountSettings()

      const group = wrapper.find('[data-testid="reader-settings__paragraph-density"]')
      expect(group.find('[data-testid="option-long"]').exists()).toBe(true)
      expect(group.find('[data-testid="option-medium"]').exists()).toBe(true)
      expect(group.find('[data-testid="option-short"]').exists()).toBe(true)
    })

    test('reflects the current paragraph_density preference', () => {
      paragraph_density.ref.value = 'short'
      const wrapper = mountSettings()

      expect(
        wrapper
          .find(
            '[data-testid="reader-settings__paragraph-density"] [data-testid="ui-option-group-value"]'
          )
          .text()
      ).toBe('short')
    })

    test('picking a density option writes paragraph_density', async () => {
      const wrapper = mountSettings()

      await wrapper.find('[data-testid="option-short"]').trigger('click')

      expect(paragraph_density.ref.value).toBe('short')
    })
  })

  describe('speed select', () => {
    test('reflects the player playback_rate as a string', () => {
      const player = makePlayer({ playback_rate: ref(1.5) })
      const wrapper = mountSettings({ player })

      expect(
        wrapper.find('[data-testid="reader-settings__speed"] [data-value]').attributes('data-value')
      ).toBe('1.5')
    })

    test('picking a speed option calls player.setPlaybackRate with a number', async () => {
      const player = makePlayer()
      const wrapper = mountSettings({ player })

      await wrapper.find('[data-testid="speed-2"]').trigger('click')

      expect(player.setPlaybackRate).toHaveBeenCalledWith(2)
      expect(typeof player.setPlaybackRate.mock.calls[0][0]).toBe('number')
    })
  })

  describe('close', () => {
    test('clicking the close button emits close', async () => {
      const wrapper = mountSettings()

      await wrapper.find('[data-testid="reader-settings__close"]').trigger('click')

      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })
})
