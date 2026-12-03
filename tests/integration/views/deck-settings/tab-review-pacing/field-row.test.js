import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { h, ref } from 'vue'
import { FieldRow } from '@tests/support/views/deck-settings/sections/tab-review-pacing/field-row/field-row'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

function makeField({ overridden = false, reset = vi.fn() } = {}) {
  return { overridden: ref(overridden), reset }
}

function makeWrapper(props = {}, slots = {}) {
  return FieldRow.mount({ props, slots })
}

beforeEach(mountOverlayLayers)

describe('FieldRow', () => {
  test('renders the label', () => {
    const wrapper = makeWrapper({ label: 'Max reviews' })
    expect(wrapper.label.text()).toContain('Max reviews')
  })

  test('renders the tooltip icon when a tooltip prop is passed', () => {
    const wrapper = makeWrapper({ label: 'Max reviews', tooltip: 'Caps daily review count' })
    expect(wrapper.tooltip.exists()).toBe(true)
  })

  test('omits the tooltip icon when the tooltip prop is not passed', () => {
    const wrapper = makeWrapper({ label: 'Max reviews' })
    expect(wrapper.tooltip.exists()).toBe(false)
  })

  test('forwards the tooltip text to the tooltip component', () => {
    const wrapper = makeWrapper({ label: 'Max reviews', tooltip: 'Caps daily review count' })
    expect(wrapper.tooltip.props('text')).toBe('Caps daily review count')
  })

  test('renders the default slot content unconditionally', () => {
    const wrapper = makeWrapper({ label: 'Max reviews' }, { default: slotStub('trailing-control') })
    expect(SlotProbe.in(wrapper, 'trailing-control').root.exists()).toBe(true)
  })

  test('renders the slot content even when a tooltip is also present', () => {
    const wrapper = makeWrapper(
      { label: 'Max reviews', tooltip: 'Caps daily review count' },
      { default: slotStub('trailing-control') }
    )
    expect(SlotProbe.in(wrapper, 'trailing-control').root.exists()).toBe(true)
    expect(wrapper.tooltip.exists()).toBe(true)
  })

  describe('reset button', () => {
    test('does not render when field.overridden is false', () => {
      const wrapper = makeWrapper({ label: 'Max reviews', field: makeField({ overridden: false }) })
      expect(wrapper.reset.exists()).toBe(false)
    })

    test('does not render when the field prop is not passed', () => {
      const wrapper = makeWrapper({ label: 'Max reviews' })
      expect(wrapper.reset.exists()).toBe(false)
    })

    test('renders when field.overridden is true', () => {
      const wrapper = makeWrapper({ label: 'Max reviews', field: makeField({ overridden: true }) })
      expect(wrapper.reset.exists()).toBe(true)
    })

    test('clicking it calls field.reset directly — no confirmation dialog, no emitted event', async () => {
      const reset = vi.fn()
      const wrapper = makeWrapper({
        label: 'Max reviews',
        field: makeField({ overridden: true, reset })
      })

      await wrapper.reset.trigger('click')

      expect(reset).toHaveBeenCalledOnce()
    })

    test('exposes its reset-to-preset-label translation as the icon-only button tooltip', async () => {
      const wrapper = makeWrapper({ label: 'Max reviews', field: makeField({ overridden: true }) })

      await wrapper.reset.trigger('pointerenter', { pointerType: 'mouse' })

      expect(Tooltip.shown().root.element.textContent.trim()).toBe('Reset')
    })
  })
})
