import { describe, test, expect } from 'vite-plus/test'
import { Tape } from '@tests/support/components/ui-kit/tape/tape'

describe('ui-kit/tape', () => {
  test('renders the label when passed', () => {
    const wrapper = Tape.mount({ props: { label: 'Tip' } })
    expect(wrapper.label.text()).toBe('Tip')
  })

  test('renders nothing in the label slot when label is omitted', () => {
    const wrapper = Tape.mount()
    expect(wrapper.label.exists()).toBe(false)
  })
})
