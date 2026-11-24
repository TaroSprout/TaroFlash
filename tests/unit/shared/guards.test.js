import { describe, expect, test } from 'vite-plus/test'
import { isFiniteNumber, isPlainObject } from '@shared/guards.ts'

describe('isPlainObject', () => {
  test('accepts object literals', () => {
    expect(isPlainObject({})).toBe(true)
    expect(isPlainObject({ a: 1 })).toBe(true)
  })

  test('rejects null, arrays, and primitives', () => {
    expect(isPlainObject(null)).toBe(false)
    expect(isPlainObject([])).toBe(false)
    expect(isPlainObject('a')).toBe(false)
    expect(isPlainObject(1)).toBe(false)
    expect(isPlainObject(undefined)).toBe(false)
  })
})

describe('isFiniteNumber', () => {
  test('accepts finite numbers including zero and negatives', () => {
    expect(isFiniteNumber(0)).toBe(true)
    expect(isFiniteNumber(-1.5)).toBe(true)
  })

  test('rejects NaN, infinities, and non-numbers', () => {
    expect(isFiniteNumber(NaN)).toBe(false)
    expect(isFiniteNumber(Infinity)).toBe(false)
    expect(isFiniteNumber(-Infinity)).toBe(false)
    expect(isFiniteNumber('1')).toBe(false)
    expect(isFiniteNumber(null)).toBe(false)
  })
})
