import { describe, test, expect } from 'vite-plus/test'
import { formatCount, romanNumeral } from '@/utils/number'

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

describe('romanNumeral', () => {
  test('writes the first twelve stages', () => {
    const numerals = Array.from({ length: 12 }, (_, index) => romanNumeral(index + 1))

    expect(numerals).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'VII',
      'VIII',
      'IX',
      'X',
      'XI',
      'XII'
    ])
  })

  test('subtracts before fifty', () => {
    expect(romanNumeral(40)).toBe('XL')
    expect(romanNumeral(49)).toBe('XLIX')
  })
})
