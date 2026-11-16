import { describe, test, expect, vi } from 'vite-plus/test'
import { pinnedLeave } from '@/utils/animations/dock-leave'

describe('pinnedLeave', () => {
  test('pins the previous box and then runs the tween when pin is true', () => {
    const el = document.createElement('div')
    const done = vi.fn()
    const tween = vi.fn(() => {
      expect(el.getAttribute('data-dock-box')).toBe('previous')
    })

    pinnedLeave(el, done, tween, true)

    expect(tween).toHaveBeenCalledWith(el, done)
  })

  test('leaves the element unpinned and still runs the tween when pin is false', () => {
    const el = document.createElement('div')
    const done = vi.fn()
    const tween = vi.fn()

    pinnedLeave(el, done, tween, false)

    expect(el.hasAttribute('data-dock-box')).toBe(false)
    expect(tween).toHaveBeenCalledWith(el, done)
  })
})
