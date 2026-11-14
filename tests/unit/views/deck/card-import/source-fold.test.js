import { describe, test, expect } from 'vite-plus/test'
import { foldSources } from '@/views/deck/card-import/source-fold'

describe('foldSources', () => {
  test('closes when the file parsed to at least one card', () => {
    expect(foldSources({ ok: true, card_count: 1 })).toBe('close')
    expect(foldSources({ ok: true, card_count: 40 })).toBe('close')
  })

  test('stays open when the file was refused', () => {
    expect(foldSources({ ok: false, card_count: 0 })).toBe('stay')
  })

  test('stays open when the file parsed but yielded no cards', () => {
    expect(foldSources({ ok: true, card_count: 0 })).toBe('stay')
  })

  test('stays open on a refusal even if a count is carried', () => {
    expect(foldSources({ ok: false, card_count: 3 })).toBe('stay')
  })
})
