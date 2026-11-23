import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { viewportHeight, viewportWidth } from '@/layout-context/measurers/viewport'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('viewportHeight', () => {
  test('follows the window as it resizes', () => {
    vi.stubGlobal('innerHeight', 669)
    expect(viewportHeight()).toBe(669)

    vi.stubGlobal('innerHeight', 951)

    expect(viewportHeight()).toBe(951)
  })
})

describe('viewportWidth', () => {
  test('follows the window as it resizes', () => {
    vi.stubGlobal('innerWidth', 1024)
    expect(viewportWidth()).toBe(1024)

    vi.stubGlobal('innerWidth', 390)

    expect(viewportWidth()).toBe(390)
  })
})
