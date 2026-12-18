import { describe, test, expect } from 'vite-plus/test'
import { newDeviceId } from '@/sync'

const V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const NOW = Date.UTC(2026, 11, 18, 10, 0, 0, 123)

function timestampOf(id) {
  const hex = id.replaceAll('-', '').slice(0, 12)
  return Number.parseInt(hex, 16)
}

describe('device ids', () => {
  test('are lowercase hyphenated version 7 ids', () => {
    const id = newDeviceId(NOW)

    expect(id).toMatch(V7)
  })

  test('carry the time they were made in their first 48 bits', () => {
    expect(timestampOf(newDeviceId(NOW))).toBe(NOW)
    expect(timestampOf(newDeviceId(0))).toBe(0)
  })

  test('from a later millisecond sort after earlier ones', () => {
    const earlier = newDeviceId(NOW)
    const later = newDeviceId(NOW + 1)

    expect(later > earlier).toBe(true)
  })

  test('are unique within one millisecond', () => {
    const ids = Array.from({ length: 1000 }, () => newDeviceId(NOW))

    expect(new Set(ids).size).toBe(1000)
  })
})
