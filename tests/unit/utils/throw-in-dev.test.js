import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { throwInDev } from '@/utils/throw-in-dev'

describe('throwInDev', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('throws the message in dev', () => {
    vi.stubEnv('DEV', true)

    expect(() => throwInDev('broken invariant')).toThrow('broken invariant')
  })

  test('does nothing outside dev', () => {
    vi.stubEnv('DEV', false)

    expect(() => throwInDev('broken invariant')).not.toThrow()
  })
})
