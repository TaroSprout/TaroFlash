import { describe, expect, test } from 'vite-plus/test'
import { addPaperclips, wholePaperclips } from '@shared/currency'

describe('wholePaperclips', () => {
  test.each([
    [0.99, 0],
    [1, 1000],
    [1.9, 1000],
    [2.5, 2000]
  ])('rounds %s down to %s thousandths', (clips, expected) => {
    expect(wholePaperclips(clips)).toBe(expected)
  })
})

describe('addPaperclips', () => {
  test('adds to the remainder without carrying below a whole paperclip', () => {
    expect(addPaperclips({ balance: 3, remainder: 200 }, 300)).toEqual({
      balance: 3,
      remainder: 500
    })
  })

  test('carries a whole paperclip into the balance when the remainder crosses 1000', () => {
    expect(addPaperclips({ balance: 3, remainder: 900 }, 200)).toEqual({
      balance: 4,
      remainder: 100
    })
  })

  test('carries several paperclips from one large amount', () => {
    expect(addPaperclips({ balance: 0, remainder: 500 }, 2700)).toEqual({
      balance: 3,
      remainder: 200
    })
  })

  test('lands exactly on a whole paperclip with nothing left over', () => {
    expect(addPaperclips({ balance: 1, remainder: 800 }, 200)).toEqual({
      balance: 2,
      remainder: 0
    })
  })
})
