import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import '@/styles/main.css'
import { pinnedLeave } from '@/utils/animations/dock-leave'

const OUTGOING_VARS = {
  '--dock-prev-box-top': '11px',
  '--dock-prev-box-bottom': '10px',
  '--dock-prev-box-start': '12px',
  '--dock-prev-box-end': '13px',
  '--dock-prev-axis': '40px',
  '--dock-prev-lane-width': '80px',
  '--dock-prev-safe-bottom': '20px',
  '--bottom-dock-prev-height': '75px'
}

let frame

function mountInFrame() {
  frame = document.createElement('div')
  frame.style.cssText = 'position:relative;width:400px;height:300px'
  for (const [name, value] of Object.entries(OUTGOING_VARS)) frame.style.setProperty(name, value)

  const child = document.createElement('div')
  child.className =
    'absolute bottom-(--dock-box-bottom) data-[dock-box=previous]:bottom-(--dock-prev-box-bottom)'
  frame.appendChild(child)
  document.body.appendChild(frame)

  return child
}

afterEach(() => {
  frame?.remove()
  frame = undefined
})

describe('pinnedLeave — outgoing box hold', () => {
  test('copies every outgoing box var onto the element when pinned', () => {
    const child = mountInFrame()

    pinnedLeave(child, vi.fn(), vi.fn(), true)

    for (const [name, value] of Object.entries(OUTGOING_VARS)) {
      expect(child.style.getPropertyValue(name)).toBe(value)
    }
    expect(child.getAttribute('data-dock-box')).toBe('previous')
  })

  test('keeps the outgoing bottom when the frame republishes the previous box mid-leave', () => {
    const child = mountInFrame()

    pinnedLeave(child, vi.fn(), vi.fn(), true)
    frame.style.setProperty('--dock-prev-box-bottom', '90px')

    expect(getComputedStyle(child).bottom).toBe('10px')
  })

  test('sets no inline vars and no marker when not pinned', () => {
    const child = mountInFrame()
    const done = vi.fn()
    const tween = vi.fn()

    pinnedLeave(child, done, tween, false)

    for (const name of Object.keys(OUTGOING_VARS)) {
      expect(child.style.getPropertyValue(name)).toBe('')
    }
    expect(child.hasAttribute('data-dock-box')).toBe(false)
    expect(tween).toHaveBeenCalledWith(child, done)
  })
})
