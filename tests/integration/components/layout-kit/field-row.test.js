import { describe, test, expect } from 'vite-plus/test'
import { FieldRow } from '@tests/support/components/layout-kit/field-row/field-row'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const options = {
  shallow: true,
  slots: { default: '<span data-testid="control">x</span>' }
}

describe('FieldRow — icon', () => {
  test('renders no icon when the prop is absent', () => {
    const row = FieldRow.mount({ ...options, props: { label: 'Daily limit' } })

    expect(row.icon.exists()).toBe(false)
  })

  test('renders the icon inside the label, passing its source through', () => {
    const row = FieldRow.mount({
      ...options,
      props: { label: 'Daily limit', icon: 'card-deck' }
    })
    const icon = row.label_icon

    expect(icon.exists()).toBe(true)
    expect(row.icon_component.props('src')).toBe('card-deck')
  })

  test('still renders the label text and control with an icon', () => {
    const row = FieldRow.mount({
      ...options,
      props: { label: 'Daily limit', icon: 'card-deck' }
    })

    expect(row.label.text()).toContain('Daily limit')
    expect(SlotProbe.in(row, 'control').root.exists()).toBe(true)
  })
})
