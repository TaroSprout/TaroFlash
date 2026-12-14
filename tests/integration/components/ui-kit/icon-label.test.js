import { describe, test, expect } from 'vite-plus/test'
import { IconLabel } from '@tests/support/components/ui-kit/icon-label/icon-label'

describe('ui-kit/icon-label', () => {
  test.each([
    ['before', 'iconLeft', 'previousElementSibling'],
    ['after', 'iconRight', 'nextElementSibling']
  ])('shows the icon %s the label when given %s', (_, prop, sibling) => {
    const lockup = IconLabel.mount({ props: { [prop]: 'torch' }, slots: { default: 'Torch' } })

    expect(lockup.label.text()).toBe('Torch')
    expect(lockup.icon.props('src')).toBe('torch')
    expect(lockup.label.element[sibling]).toBe(lockup.icon.element)
  })

  test.each([
    ['a span by default', undefined, 'SPAN'],
    ['the element it is given', 'strong', 'STRONG']
  ])('renders as %s', (_, as, tag) => {
    const lockup = IconLabel.mount({
      props: { iconLeft: 'torch', as },
      slots: { default: 'Torch' }
    })

    expect(lockup.root.element.tagName).toBe(tag)
  })
})
