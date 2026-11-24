import { describe, test, expect } from 'vite-plus/test'
import UiIcon from '@/components/ui-kit/icon.vue'
import FieldRow from '@/components/layout-kit/field-row.vue'
import { mountWith } from '@tests/helpers/mount'

const options = {
  shallow: true,
  slots: { default: '<span data-testid="control">x</span>' }
}

describe('FieldRow — icon', () => {
  test('renders no icon when the prop is absent', () => {
    const wrapper = mountWith(FieldRow, { ...options, props: { label: 'Daily limit' } })

    expect(wrapper.find('[data-testid="field-row__icon"]').exists()).toBe(false)
  })

  test('renders the icon inside the label, passing its source through', () => {
    const wrapper = mountWith(FieldRow, {
      ...options,
      props: { label: 'Daily limit', icon: 'card-deck' }
    })
    const icon = wrapper.find('[data-testid="field-row__label"] [data-testid="field-row__icon"]')

    expect(icon.exists()).toBe(true)
    expect(wrapper.findComponent(UiIcon).props('src')).toBe('card-deck')
  })

  test('still renders the label text and control with an icon', () => {
    const wrapper = mountWith(FieldRow, {
      ...options,
      props: { label: 'Daily limit', icon: 'card-deck' }
    })

    expect(wrapper.find('[data-testid="field-row__label"]').text()).toContain('Daily limit')
    expect(wrapper.find('[data-testid="control"]').exists()).toBe(true)
  })
})
