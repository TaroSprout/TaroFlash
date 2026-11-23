import { describe, test, expect, afterEach } from 'vite-plus/test'
import { isRendered } from '@/platform/rendered'

function makeEl(style = {}) {
  const el = document.createElement('div')
  el.textContent = 'content'
  Object.assign(el.style, style)
  return el
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('isRendered', () => {
  test('returns false for undefined', () => {
    expect(isRendered(undefined)).toBe(false)
  })

  test('returns false for an element outside the document', () => {
    expect(isRendered(makeEl())).toBe(false)
  })

  test('returns true for an attached, displayed element', () => {
    const el = makeEl()
    document.body.appendChild(el)

    expect(isRendered(el)).toBe(true)
  })

  test('returns false for an attached element with display none', () => {
    const el = makeEl({ display: 'none' })
    document.body.appendChild(el)

    expect(isRendered(el)).toBe(false)
  })

  test('returns false when an ancestor has display none', () => {
    const parent = makeEl({ display: 'none' })
    const el = makeEl()
    parent.appendChild(el)
    document.body.appendChild(parent)

    expect(isRendered(el)).toBe(false)
  })

  test('returns true for an element with visibility hidden', () => {
    const el = makeEl({ visibility: 'hidden' })
    document.body.appendChild(el)

    expect(isRendered(el)).toBe(true)
  })
})
