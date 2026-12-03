import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, ref, useAttrs } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pacingFieldsKey } from '@/views/deck-settings/tab-review-pacing/use-pacing-fields'
import { SchedulingSection } from '@tests/support/views/deck-settings/sections/tab-review-pacing/scheduling-section/scheduling-section'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Stubs ─────────────────────────────────────────────────────────────────────
// AdvancedReveal owns its own reveal chrome (scrim/badge/persistence), covered
// directly in advanced-reveal.test.js — here it's a pass-through so this suite
// stays scoped to the field list scheduling-section renders into its slot.

const AdvancedRevealStub = defineComponent({
  name: 'AdvancedReveal',
  setup:
    (_props, { slots }) =>
    () =>
      h('div', { 'data-testid': 'advanced-reveal-stub' }, slots.default?.())
})

const SelectMenuStub = defineComponent({
  name: 'UiSelectMenu',
  props: { options: { type: Array, default: () => [] }, modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  inheritAttrs: false,
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'select',
        {
          ...attrs,
          'data-testid': 'ui-select-menu',
          value: props.modelValue,
          onChange: (e) => emit('update:modelValue', e.target.value)
        },
        props.options.map((o) => h('option', { value: o.value }, o.label))
      )
  }
})

const SpinboxStub = defineComponent({
  name: 'UiSpinbox',
  props: { value: { type: Number, required: true }, min: Number, max: Number, suffix: String },
  emits: ['update:value'],
  inheritAttrs: false,
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        {
          ...attrs,
          'data-testid': 'ui-spinbox',
          'data-value': String(props.value),
          'data-suffix': props.suffix,
          'data-min': String(props.min),
          'data-max': String(props.max)
        },
        [
          h(
            'button',
            {
              'data-testid': 'ui-spinbox__increment',
              onClick: () => emit('update:value', props.value + 1)
            },
            '+'
          )
        ]
      )
  }
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeField({ value = 0, overridden = false, reset = () => {} } = {}) {
  return { value: ref(value), overridden: ref(overridden), reset }
}

function makePacingFields(fieldOverrides = {}) {
  return {
    fields: {
      desired_retention: makeField({ value: 90 }),
      max_interval: makeField({ value: 0 }),
      leech_threshold: makeField({ value: 24 }),
      learning_steps: {
        ...makeField({ value: '1m-10m' }),
        options: ref([{ value: '1m-10m', label: 'label' }])
      },
      relearning_steps: {
        ...makeField({ value: '10m' }),
        options: ref([{ value: '10m', label: 'label' }])
      },
      ...fieldOverrides
    }
  }
}

function makeWrapper({ fieldOverrides = {} } = {}) {
  const pacing_fields = makePacingFields(fieldOverrides)
  const wrapper = SchedulingSection.mount({
    global: {
      provide: { [pacingFieldsKey]: pacing_fields },
      stubs: {
        AdvancedReveal: AdvancedRevealStub,
        UiSelectMenu: SelectMenuStub,
        UiSpinbox: SpinboxStub
      },
      mocks: { $t: (k) => k }
    }
  })
  return { wrapper, pacing_fields }
}

// ── rendering ─────────────────────────────────────────────────────────────────

describe('SchedulingSection — rendering', () => {
  test('renders retention, max-interval, leech-threshold, learning-steps, and relearning-steps rows inside the advanced-reveal slot', () => {
    const { wrapper } = makeWrapper()
    const slot = new SchedulingSection(SlotProbe.in(wrapper, 'advanced-reveal-stub'))
    expect(slot.retention.exists()).toBe(true)
    expect(slot.max_interval.exists()).toBe(true)
    expect(slot.leech_threshold.exists()).toBe(true)
    expect(slot.learning_steps.exists()).toBe(true)
    expect(slot.relearning_steps.exists()).toBe(true)
  })

  test('caps the retention spinbox at DESIRED_RETENTION_BOUNDS (70-97)', () => {
    const { wrapper } = makeWrapper()
    const spinbox = SlotProbe.in(wrapper.retention, 'ui-spinbox').root
    expect(spinbox.attributes('data-min')).toBe('70')
    expect(spinbox.attributes('data-max')).toBe('97')
  })
})

// ── learning-steps / relearning-steps ─────────────────────────────────────────

describe('SchedulingSection — learning-steps / relearning-steps', () => {
  test('selecting a learning-steps key writes through fields.learning_steps.value', async () => {
    const { wrapper, pacing_fields } = makeWrapper()

    await SlotProbe.in(wrapper.learning_steps, 'ui-select-menu').root.setValue('1m-10m')

    expect(pacing_fields.fields.learning_steps.value.value).toBe('1m-10m')
  })

  test('selecting a relearning-steps key writes through fields.relearning_steps.value', async () => {
    const { wrapper, pacing_fields } = makeWrapper()

    await SlotProbe.in(wrapper.relearning_steps, 'ui-select-menu').root.setValue('10m')

    expect(pacing_fields.fields.relearning_steps.value.value).toBe('10m')
  })
})

// ── spinbox writes ────────────────────────────────────────────────────────────

describe('SchedulingSection — spinbox writes', () => {
  test('bumping the retention spinbox writes through fields.desired_retention.value', async () => {
    const { wrapper, pacing_fields } = makeWrapper()

    await SlotProbe.in(wrapper.retention, 'ui-spinbox__increment').root.trigger('click')

    expect(pacing_fields.fields.desired_retention.value.value).toBe(91)
  })

  test('bumping the max-interval spinbox writes through fields.max_interval.value', async () => {
    const { wrapper, pacing_fields } = makeWrapper()

    await SlotProbe.in(wrapper.max_interval, 'ui-spinbox__increment').root.trigger('click')

    expect(pacing_fields.fields.max_interval.value.value).toBe(1)
  })

  test('bumping the leech-threshold spinbox writes through fields.leech_threshold.value', async () => {
    const { wrapper, pacing_fields } = makeWrapper()

    await SlotProbe.in(wrapper.leech_threshold, 'ui-spinbox__increment').root.trigger('click')

    expect(pacing_fields.fields.leech_threshold.value.value).toBe(25)
  })
})

// ── reset wiring ──────────────────────────────────────────────────

describe('SchedulingSection — reset wiring', () => {
  test('resetting the max-interval row calls fields.max_interval.reset', async () => {
    const resetMaxInterval = vi.fn()
    const { wrapper } = makeWrapper({
      fieldOverrides: {
        max_interval: makeField({ overridden: true, reset: resetMaxInterval })
      }
    })

    await wrapper.max_interval_row.reset.trigger('click')

    expect(resetMaxInterval).toHaveBeenCalledOnce()
  })

  test('resetting the leech-threshold row calls fields.leech_threshold.reset', async () => {
    const resetLeechThreshold = vi.fn()
    const { wrapper } = makeWrapper({
      fieldOverrides: {
        leech_threshold: makeField({ overridden: true, reset: resetLeechThreshold })
      }
    })

    await wrapper.leech_threshold_row.reset.trigger('click')

    expect(resetLeechThreshold).toHaveBeenCalledOnce()
  })
})
