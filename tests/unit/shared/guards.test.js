import { describe, expect, test } from 'vite-plus/test'
import {
  isCount,
  isFiniteNumber,
  isNonEmptyString,
  isPlainObject,
  isStoredId,
  isString
} from '@shared/guards.ts'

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

describe('isCount', () => {
  test('accepts an integer at or above the minimum', () => {
    expect(isCount(0, 0)).toBe(true)
    expect(isCount(3, 1)).toBe(true)
  })

  test('rejects a value below the minimum, a fraction, or a non-number', () => {
    expect(isCount(0, 1)).toBe(false)
    expect(isCount(1.5, 0)).toBe(false)
    expect(isCount(Infinity, 0)).toBe(false)
    expect(isCount('2', 0)).toBe(false)
  })
})

describe('isString', () => {
  test('accepts any string including the empty one', () => {
    expect(isString('a')).toBe(true)
    expect(isString('')).toBe(true)
  })

  test('rejects non-strings', () => {
    expect(isString(1)).toBe(false)
    expect(isString(null)).toBe(false)
    expect(isString(undefined)).toBe(false)
    expect(isString(['a'])).toBe(false)
  })
})

describe('isNonEmptyString', () => {
  test('accepts a string with content', () => {
    expect(isNonEmptyString('a')).toBe(true)
    expect(isNonEmptyString(' ')).toBe(true)
  })

  test('rejects the empty string and non-strings', () => {
    expect(isNonEmptyString('')).toBe(false)
    expect(isNonEmptyString(1)).toBe(false)
    expect(isNonEmptyString(null)).toBe(false)
  })
})

describe('isStoredId', () => {
  test('accepts a whole number and non-empty text, and rejects anything else', () => {
    expect([1, '1', 'a1b2'].map(isStoredId)).toEqual([true, true, true])
    expect(['', null, 1.5].map(isStoredId)).toEqual([false, false, false])
  })
})
