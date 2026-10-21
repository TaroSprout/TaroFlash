import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { mockTo, mockUseMotionStore } = vi.hoisted(() => ({
  mockTo: vi.fn((_el, vars) => vars.onComplete?.()),
  mockUseMotionStore: vi.fn()
}))

vi.mock('gsap', () => ({ gsap: { to: mockTo } }))
vi.mock('@/stores/motion', () => ({ useMotionStore: mockUseMotionStore }))

import {
  freezeMotionSafe,
  revealSnapshot,
  scaleSnapshot,
  takeSnapshot
} from '@/utils/animations/reader-freeze'

beforeEach(() => {
  vi.clearAllMocks()
  mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: false })
})

describe('freezeMotionSafe', () => {
  test('is false under reduced motion', () => {
    mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: true })
    expect(freezeMotionSafe()).toBe(false)
  })
})

const SIZE = { width: 800, height: 600 }

describe('takeSnapshot', () => {
  test('covers the host with a blurred copy of each layer', () => {
    const host = document.createElement('div')
    const layer = document.createElement('div')
    layer.innerHTML = '<p>page</p>'

    const overlay = takeSnapshot(host, [layer], SIZE)

    expect(overlay.parentElement).toBe(host)
    expect(overlay.dataset.testid).toBe('reader__snapshot')
    expect(overlay.style.pointerEvents).toBe('none')

    const frame = overlay.firstElementChild
    expect(frame.style.filter).toBe('blur(3px)')
    expect(frame.innerHTML).toBe('<div><p>page</p></div>')
    expect(layer.parentElement).toBe(null)
  })

  test('pins the copy to the size it was laid out at, not the host', () => {
    const host = document.createElement('div')
    host.style.width = '500px'

    const overlay = takeSnapshot(host, [document.createElement('div')], SIZE)

    expect(overlay.firstElementChild.style.width).toBe('800px')
    expect(overlay.firstElementChild.style.height).toBe('600px')
  })

  test('keeps the scroll offset of a scrolled element', () => {
    const host = document.createElement('div')
    Object.assign(host.style, { position: 'relative', width: '300px', height: '100px' })
    document.body.append(host)

    const layer = document.createElement('div')
    layer.innerHTML =
      '<div data-scroller style="width: 300px; overflow-x: auto"><div style="width: 1200px; height: 10px"></div></div>'
    document.body.append(layer)
    layer.querySelector('[data-scroller]').scrollLeft = 600

    const overlay = takeSnapshot(host, [layer], SIZE)

    expect(overlay.querySelector('[data-scroller]').scrollLeft).toBe(600)
    host.remove()
    layer.remove()
  })
})

describe('scaleSnapshot', () => {
  test('stretches the copy, not its backdrop', () => {
    const overlay = takeSnapshot(
      document.createElement('div'),
      [document.createElement('div')],
      SIZE
    )

    scaleSnapshot(overlay, 1.5, 1)

    expect(overlay.firstElementChild.style.transform).toBe('scale(1.5, 1)')
    expect(overlay.style.transform).toBe('')
  })
})

describe('revealSnapshot', () => {
  test('fades the overlay out, then removes it', async () => {
    const host = document.createElement('div')
    const overlay = document.createElement('div')
    host.append(overlay)

    await revealSnapshot(overlay)

    expect(mockTo).toHaveBeenCalledWith(overlay, expect.objectContaining({ opacity: 0 }))
    expect(overlay.parentElement).toBe(null)
  })

  test('removes it at once under reduced motion', async () => {
    mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: true })
    const host = document.createElement('div')
    const overlay = document.createElement('div')
    host.append(overlay)

    await revealSnapshot(overlay)

    expect(mockTo).not.toHaveBeenCalled()
    expect(overlay.parentElement).toBe(null)
  })
})
