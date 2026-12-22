import { test, expect } from 'vite-plus/test'
import { withTextCardIds } from '@/utils/card/text-ids'

test('turns numeric card and deck ids into text', () => {
  expect(withTextCardIds({ id: 7, deck_id: 1 })).toEqual({ id: '7', deck_id: '1' })
})

test('a missing deck_id stays missing', () => {
  expect(withTextCardIds({ id: 7 })).toStrictEqual({ id: '7' })
})
