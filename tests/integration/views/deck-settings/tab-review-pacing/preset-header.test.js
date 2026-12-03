import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { defineComponent, ref } from 'vue'
import { pacingFieldsKey } from '@/views/deck-settings/tab-review-pacing/use-pacing-fields'
import { motionStoreStub } from '@tests/fixtures/motion'
import { PresetHeader } from '@tests/support/views/deck-settings/sections/tab-review-pacing/preset-header/preset-header'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Mocks ─────────────────────────────────────────────────────────────────────
// Fade transitions resolve instantly so the reset button is present/absent
// synchronously under test.

const { mockFadeEnter, mockFadeLeave } = vi.hoisted(() => ({
  mockFadeEnter: vi.fn((_el, done) => done?.()),
  mockFadeLeave: vi.fn((_el, done) => done?.())
}))
vi.mock('@/utils/animations/fade', () => ({ fadeEnter: mockFadeEnter, fadeLeave: mockFadeLeave }))

const PresetChipStub = defineComponent({
  name: 'PresetChip',
  setup: () => slotStub('preset-chip-stub')
})

// ── Fixture ───────────────────────────────────────────────────────────────────

const mounted_wrappers = []

function makeWrapper({ override_count = 0 } = {}) {
  const resetAllOverrides = vi.fn()
  const pacing_fields = {
    override_count: ref(override_count),
    resetAllOverrides
  }
  const wrapper = PresetHeader.mount({
    global: {
      provide: { [pacingFieldsKey]: pacing_fields },
      stubs: { PresetChip: PresetChipStub }
    },
    attachTo: document.body
  })
  mounted_wrappers.push(wrapper)
  return { wrapper, pacing_fields, resetAllOverrides }
}

afterEach(() => {
  mounted_wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

// ── reset button visibility ────────────────────────────────────

describe('PresetHeader — reset button visibility', () => {
  test('hides the reset button when override_count is 0', () => {
    const { wrapper } = makeWrapper({ override_count: 0 })
    expect(wrapper.reset_all.exists()).toBe(false)
  })

  test('shows the reset button when override_count > 0', () => {
    const { wrapper } = makeWrapper({ override_count: 1 })
    expect(wrapper.reset_all.exists()).toBe(true)
  })
})

// ── reset button label ─────────────────────────────────────────

describe('PresetHeader — reset button label', () => {
  test('renders "Reset (N)" with the current override_count, no singular/plural split', () => {
    const { wrapper } = makeWrapper({ override_count: 1 })
    expect(wrapper.reset_all_label.text()).toBe('Reset (1)')
  })

  test('renders the same "Reset (N)" shape for a count greater than one', () => {
    const { wrapper } = makeWrapper({ override_count: 3 })
    expect(wrapper.reset_all_label.text()).toBe('Reset (3)')
  })
})

// ── reset-all wiring ─────────────────────────────────────────────

describe('PresetHeader — preset-header__reset-all', () => {
  test('pressing reset-all calls resetAllOverrides', async () => {
    const { wrapper, resetAllOverrides } = makeWrapper({ override_count: 2 })

    await wrapper.reset_all.trigger('click')

    expect(resetAllOverrides).toHaveBeenCalledOnce()
  })
})

// ── removed markup ──────────────────────────────────────────────

describe('PresetHeader — removed divergence markup', () => {
  test('never renders a preset-header__divergence or preset-header__count element', () => {
    const { wrapper } = makeWrapper({ override_count: 2 })
    expect(SlotProbe.in(wrapper, 'preset-header__divergence').root.exists()).toBe(false)
    expect(SlotProbe.in(wrapper, 'preset-header__count').root.exists()).toBe(false)
  })
})

// ── structure ─────────────────────────────────────────────────────────────────

describe('PresetHeader — structure', () => {
  test('renders the preset-chip inside its controls', () => {
    const { wrapper } = makeWrapper()
    expect(SlotProbe.in(wrapper, 'preset-chip-stub').root.exists()).toBe(true)
  })
})
