import { describe, test, expect } from 'vite-plus/test'
import { textDeckIds, withTextDeckId, withTextId } from '@/utils/deck/text-ids'

describe('text deck ids', () => {
  test.each([
    [withTextId, { id: 1, title: 'A' }, { id: '1', title: 'A' }],
    [withTextId, { id: '1' }, { id: '1' }],
    [withTextDeckId, { id: 7, deck_id: 1 }, { id: 7, deck_id: '1' }],
    [withTextDeckId, { id: 7, deck_id: '1' }, { id: 7, deck_id: '1' }]
  ])('%o turns %o into %o without touching the input', (convert, row, expected) => {
    const before = { ...row }
    expect(convert(row)).toEqual(expected)
    expect(row).toEqual(before)
  })

  test('a missing deck_id stays missing', () => {
    expect(withTextDeckId({ id: 7 })).not.toHaveProperty('deck_id')
  })

  test('textDeckIds converts a mixed list', () => {
    expect(textDeckIds([1, '2'])).toEqual(['1', '2'])
  })
})
