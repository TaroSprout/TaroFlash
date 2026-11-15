import { describe, test, expect, vi } from 'vite-plus/test'

const { mockSlideIn, mockSlideOut } = vi.hoisted(() => ({
  mockSlideIn: vi.fn(),
  mockSlideOut: vi.fn()
}))

vi.mock('@/utils/animations/dock-slide', () => ({
  dockSlideIn: mockSlideIn,
  dockSlideOut: mockSlideOut
}))

import { sheetEnter, sheetLeave } from '@/overlay/placement/sheet'

describe('sheet motion', () => {
  test('sheetEnter slides the element in and hands over done', () => {
    const el = document.createElement('div')
    const done = vi.fn()

    sheetEnter(el, done)

    expect(mockSlideIn).toHaveBeenCalledWith(el, done)
  })

  test('sheetLeave slides the element out and hands over done', () => {
    const el = document.createElement('div')
    const done = vi.fn()

    sheetLeave(el, done)

    expect(mockSlideOut).toHaveBeenCalledWith(el, done)
  })
})
