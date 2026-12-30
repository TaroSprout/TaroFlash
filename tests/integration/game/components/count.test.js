import { describe, test, expect } from 'vite-plus/test'
import { Count } from '@tests/support/game/components/count/count'

function countOf(kind) {
  return Count.mount({ props: { count: 1234, kind } })
}

describe('count', () => {
  test('is a formatted number, then its icon', () => {
    const count = countOf('beads')
    const parts = Array.from(count.root.element.children)

    expect(count.number.text()).toBe('1,234')
    expect(parts).toEqual([count.number.element, count.icon.element])
  })

  test('has its own drawing for each currency', () => {
    const beads = countOf('beads').drawing.attributes('src')
    const fortune = countOf('fortune').drawing.attributes('src')

    expect(beads).toBeTruthy()
    expect(fortune).toBeTruthy()
    expect(beads).not.toBe(fortune)
  })

  test.each(['beads', 'fortune'])('says nothing but its number for %s', (kind) => {
    const count = countOf(kind)

    expect(count.text()).toBe('1,234')
    expect(count.drawing.attributes('alt')).toBe('')
  })
})
