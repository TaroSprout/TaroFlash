import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { viewportHeight } from '@/layout-context/measurers/viewport'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('viewportHeight', () => {
  test('reads the window inner height', () => {
    vi.stubGlobal('innerHeight', 669)

    expect(viewportHeight()).toBe(669)
  })

  test('follows the window as it resizes', () => {
    vi.stubGlobal('innerHeight', 669)
    const before = viewportHeight()

    vi.stubGlobal('innerHeight', 951)

    expect(viewportHeight()).not.toBe(before)
    expect(viewportHeight()).toBe(951)
  })
})
