import { describe, test, expect } from 'vite-plus/test'
import { Tag } from '@tests/support/components/ui-kit/tag/tag'

describe('ui-kit/tag', () => {
  test('renders default slot content', () => {
    const wrapper = Tag.mount({ slots: { default: 'hello' } })
    expect(wrapper.text()).toBe('hello')
  })

  test('right-notched (default) uses pl-4 + pr-5 padding bias', () => {
    const wrapper = Tag.mount({ slots: { default: 'x' } })
    const classes = wrapper.classes()
    expect(classes).toContain('pl-4')
    expect(classes).toContain('pr-5')
  })

  test('left-notched flips padding to pl-5 + pr-4', () => {
    const wrapper = Tag.mount({ props: { notchSide: 'left' }, slots: { default: 'x' } })
    const classes = wrapper.classes()
    expect(classes).toContain('pl-5')
    expect(classes).toContain('pr-4')
  })

  test('applies the mask style for the chosen notch side', () => {
    const right = Tag.mount({ slots: { default: 'x' } })
    const left = Tag.mount({ props: { notchSide: 'left' }, slots: { default: 'x' } })
    expect(right.attr('style')).toContain('mask')
    expect(left.attr('style')).toContain('mask')
    // both render a non-empty mask but the geometry differs
    const rMask = right.attr('style')
    const lMask = left.attr('style')
    expect(rMask).not.toBe(lMask)
  })
})
