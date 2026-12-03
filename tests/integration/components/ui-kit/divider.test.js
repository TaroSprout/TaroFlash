import { describe, test, expect } from 'vite-plus/test'
import { slotStub } from '@tests/helpers/slot-stub'
import { Divider } from '@tests/support/components/ui-kit/divider/divider'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

function mountDivider(props = {}, slots = {}) {
  return Divider.mount({ shallow: true, props, slots })
}

describe('UiDivider', () => {
  describe('structure', () => {
    test('renders the divider root element', () => {
      const wrapper = mountDivider()
      expect(wrapper.exists).toBe(true)
    })

    test('always renders a horizontal rule', () => {
      const wrapper = mountDivider()
      expect(wrapper.rule.exists()).toBe(true)
    })
  })

  describe('label prop', () => {
    test('renders the label text when provided', () => {
      const wrapper = mountDivider({ label: 'Or' })
      expect(wrapper.text()).toContain('Or')
    })

    test('renders a second hr alongside the label', () => {
      const wrapper = mountDivider({ label: 'Or' })
      expect(wrapper.rules).toHaveLength(2)
    })

    test('does NOT render a second hr when label is absent', () => {
      const wrapper = mountDivider()
      expect(wrapper.rules).toHaveLength(1)
    })
  })

  describe('dashed prop', () => {
    test('hr does not have border-dashed class when dashed is false', () => {
      const wrapper = mountDivider({ dashed: false })
      expect(wrapper.rule.attributes('class') ?? '').not.toContain('border-dashed')
    })
  })

  describe('start/end slots', () => {
    test('renders content in the start slot to the left of the rule', () => {
      const wrapper = mountDivider({}, { start: slotStub('start-content', 'Left', 'span') })
      expect(SlotProbe.in(wrapper, 'start-content').exists).toBe(true)
      expect(SlotProbe.in(wrapper, 'start-content').text()).toBe('Left')
    })

    test('renders content in the end slot to the right of the rule', () => {
      const wrapper = mountDivider({}, { end: slotStub('end-content', 'Right', 'span') })
      expect(SlotProbe.in(wrapper, 'end-content').exists).toBe(true)
      expect(SlotProbe.in(wrapper, 'end-content').text()).toBe('Right')
    })

    test('renders both start and end slots simultaneously', () => {
      const wrapper = mountDivider(
        {},
        {
          start: slotStub('start-content', 'Left', 'span'),
          end: slotStub('end-content', 'Right', 'span')
        }
      )
      expect(SlotProbe.in(wrapper, 'start-content').exists).toBe(true)
      expect(SlotProbe.in(wrapper, 'end-content').exists).toBe(true)
    })

    test('label prop still works alongside empty start/end slots', () => {
      const wrapper = mountDivider({ label: 'Or' })
      expect(wrapper.text()).toContain('Or')
      expect(wrapper.rules).toHaveLength(2)
    })
  })
})
