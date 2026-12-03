import { describe, test, expect } from 'vite-plus/test'
import { slotStub } from '@tests/helpers/slot-stub'
import { LabeledSection } from '@tests/support/components/layout-kit/labeled-section/labeled-section'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

describe('LabeledSection', () => {
  test('renders the label and root testid', () => {
    const section = LabeledSection.mount({ shallow: true, props: { label: 'Cards' } })
    expect(section.root.exists()).toBe(true)
    expect(section.label.text()).toBe('Cards')
  })

  test('renders default slot content', () => {
    const section = LabeledSection.mount({
      shallow: true,
      props: { label: 'Cards' },
      slots: { default: slotStub('child') }
    })
    expect(SlotProbe.in(() => section.content, 'child').root.exists()).toBe(true)
  })

  test('omits description block when description is unset', () => {
    const section = LabeledSection.mount({ shallow: true, props: { label: 'Cards' } })
    expect(section.description.exists()).toBe(false)
  })

  test('renders description when provided', () => {
    const section = LabeledSection.mount({
      shallow: true,
      props: { label: 'Daily Limits', description: 'Cap how many cards per day.' }
    })
    expect(section.description.text()).toBe('Cap how many cards per day.')
  })

  test('omits actions slot wrapper when no slot is provided', () => {
    const section = LabeledSection.mount({ shallow: true, props: { label: 'Cards' } })
    expect(section.actions.exists()).toBe(false)
  })

  test('renders actions slot beside the label when provided', () => {
    const section = LabeledSection.mount({
      shallow: true,
      props: { label: 'Cards' },
      slots: { actions: slotStub('child') }
    })
    const actions = section.actions
    expect(actions.exists()).toBe(true)
    expect(SlotProbe.in(actions, 'child').root.exists()).toBe(true)
  })
})
