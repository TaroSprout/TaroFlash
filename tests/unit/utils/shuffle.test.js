import { describe, test, expect } from 'vite-plus/test'
import { shuffle } from '@/utils/shuffle'

const ITEMS = ['a', 'b', 'c', 'd']

function rolling(...rolls) {
  return () => rolls.shift()
}

describe('shuffle', () => {
  test('keeps every item', () => {
    expect(shuffle(ITEMS, Math.random).sort()).toEqual(ITEMS)
  })

  test.each([
    [
      [0, 0, 0],
      ['b', 'c', 'd', 'a']
    ],
    [
      [0.5, 0.5, 0.5],
      ['a', 'd', 'b', 'c']
    ],
    [
      [0.99, 0.99, 0.99],
      ['a', 'b', 'c', 'd']
    ]
  ])('follows the rolls %j', (rolls, shuffled) => {
    expect(shuffle(ITEMS, rolling(...rolls))).toEqual(shuffled)
  })

  test('leaves the list it was given unchanged', () => {
    const items = [...ITEMS]

    shuffle(items, () => 0)

    expect(items).toEqual(ITEMS)
  })
})
