import { describe, test, expect, afterEach } from 'vite-plus/test'
import { setSignedInDestination } from '@/stores/session'
import { resolveSignedInDestination } from '@/stores/session/destination'

describe('resolveSignedInDestination', () => {
  afterEach(() => {
    setSignedInDestination(() => null)
  })

  test('defaults to null', () => {
    expect(resolveSignedInDestination()).toBeNull()
  })

  test('returns what the registered resolver returns', () => {
    setSignedInDestination(() => '/deck/123')

    expect(resolveSignedInDestination()).toBe('/deck/123')
  })

  test('the latest resolver replaces the earlier one', () => {
    setSignedInDestination(() => '/a')
    setSignedInDestination(() => '/b')

    expect(resolveSignedInDestination()).toBe('/b')
  })
})
