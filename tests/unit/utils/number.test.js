import { describe, test, expect } from 'vite-plus/test'
import { formatCount } from '@/utils/number'

describe('formatCount', () => {
  test('groups thousands for the given locale', () => {
    expect(formatCount(100078, 'en-us')).toBe('100,078')
  })

  test('leaves small numbers bare', () => {
    expect(formatCount(42, 'en-us')).toBe('42')
  })

  test('follows the locale grouping convention', () => {
    expect(formatCount(1234567, 'de-de')).toBe('1.234.567')
  })

  test('drops fractions', () => {
    expect(formatCount(1234.6, 'en-us')).toBe('1,235')
  })
})
