import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { runtime } from '@/platform/runtime'

const state = vi.hoisted(() => ({ native: false, standalone: false }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => state.native },
  registerPlugin: () => ({})
}))

describe('runtime', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query) => ({
        matches: query === '(display-mode: standalone)' && state.standalone
      }))
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    state.native = false
    state.standalone = false
  })

  test('is browser on the web when not standalone', () => {
    expect(runtime()).toBe('browser')
  })

  test('is installed on the web when standalone', () => {
    state.standalone = true
    expect(runtime()).toBe('installed')
  })

  test('is app on the native platform', () => {
    state.native = true
    expect(runtime()).toBe('app')
  })

  test('is app on the native platform even when standalone matches', () => {
    state.native = true
    state.standalone = true
    expect(runtime()).toBe('app')
  })
})
