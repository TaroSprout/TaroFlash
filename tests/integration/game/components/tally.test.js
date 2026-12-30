import { describe, test, expect } from 'vite-plus/test'
import { Tally } from '@tests/support/game/components/tally/tally'

describe('tally', () => {
  test.each([
    ['score', 'text-[28px]'],
    ['target', 'text-[13px]']
  ])('shows a %s as a formatted number in its own size and colour', (kind, size) => {
    const tally = Tally.mount({ props: { count: 1234, kind } })

    expect(tally.text()).toBe('1,234')
    expect(tally.classes()).toEqual(expect.arrayContaining([size, `text-round-${kind}`]))
  })
})
