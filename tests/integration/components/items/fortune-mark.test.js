import { describe, test, expect } from 'vite-plus/test'
import { FortuneMark } from '@tests/support/components/items/fortune-mark/fortune-mark'

describe('FortuneMark', () => {
  test.each([
    ['pill', undefined, true],
    ['pill', 'pill', true],
    ['ink', 'ink', false]
  ])('the %s variant (variant=%s) sits on a chip: %s', (shown, variant, on_chip) => {
    const mark = FortuneMark.mount({ props: { variant }, slots: { default: '+0.1' } })

    expect(mark.attr('data-variant')).toBe(shown)
    expect(mark.chip.exists()).toBe(on_chip)
    expect(mark.lockup.label.text()).toBe('+0.1')
    expect(mark.lockup.icon.props('src')).toBe('fortune')
  })

  test('carries the palette its caller sets', () => {
    const mark = FortuneMark.mount({
      attrs: { 'data-palette': 'purple' },
      slots: { default: 'Fortune' }
    })

    expect(mark.attr('data-palette')).toBe('purple')
  })
})
