import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { keyboard_listeners, remove, Keyboard, platform } = vi.hoisted(() => {
  const keyboard_listeners = {}
  const remove = vi.fn()
  const Keyboard = {
    addListener: vi.fn((event, fn) => {
      keyboard_listeners[event] = fn
      return Promise.resolve({ remove })
    })
  }

  return { keyboard_listeners, remove, Keyboard, platform: { native: false } }
})

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: vi.fn(() => ({}))
}))
vi.mock('@capacitor/keyboard', () => ({ Keyboard }))

let fresh = 0

async function load(native) {
  platform.native = native
  return import(/* @vite-ignore */ `/src/platform/keyboard.ts?fresh=${++fresh}`)
}

function makeViewport(height) {
  const viewport = new EventTarget()
  viewport.height = height
  viewport.offsetTop = 0
  return viewport
}

function stubCoarsePointer(coarse) {
  const coarse_query = new EventTarget()
  coarse_query.matches = coarse
  coarse_query.media = '(pointer: coarse)'
  vi.stubGlobal('matchMedia', (query) => {
    if (query === '(pointer: coarse)') return coarse_query
    const mql = new EventTarget()
    mql.matches = false
    mql.media = query
    return mql
  })
  return coarse_query
}

beforeEach(() => {
  for (const key of Object.keys(keyboard_listeners)) delete keyboard_listeners[key]
  Keyboard.addListener.mockClear()
  remove.mockClear()
  document.documentElement.style.removeProperty('--keyboard-height')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.documentElement.style.removeProperty('--keyboard-height')
})

describe('onKeyboard on the web', () => {
  let viewport
  let stop

  beforeEach(() => {
    vi.useFakeTimers()
    viewport = makeViewport(800)
    vi.stubGlobal('visualViewport', viewport)
    stubCoarsePointer(true)
  })

  afterEach(() => {
    stop?.()
    stop = undefined
  })

  function shrinkTo(height) {
    viewport.height = height
    viewport.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(120)
  }

  test('reports closed on start', async () => {
    const { onKeyboard } = await load(false)
    const listener = vi.fn()
    stop = onKeyboard(listener)
    expect(listener.mock.calls).toEqual([[false]])
  })

  test('reports open when the viewport shrinks while an input is focused', async () => {
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(500)

    expect(listener).toHaveBeenLastCalledWith(true)
  })

  test('reports open for a focused textarea and contenteditable', async () => {
    const { onKeyboard } = await load(false)
    const textarea = document.createElement('textarea')
    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    document.body.append(textarea, editable)
    const listener = vi.fn()
    stop = onKeyboard(listener)

    textarea.focus()
    shrinkTo(500)
    expect(listener).toHaveBeenLastCalledWith(true)

    shrinkTo(800)
    expect(listener).toHaveBeenLastCalledWith(false)

    editable.focus()
    shrinkTo(500)
    expect(listener).toHaveBeenLastCalledWith(true)
  })

  test('reports closed when the viewport shrinks with nothing editable focused', async () => {
    const { onKeyboard } = await load(false)
    const button = document.createElement('button')
    document.body.append(button)
    button.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(500)

    expect(listener.mock.calls).toEqual([[false], [false]])
  })

  test('reports closed when the viewport shrinks with no active element', async () => {
    const { onKeyboard } = await load(false)
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null)
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(500)

    expect(listener.mock.calls).toEqual([[false], [false]])
  })

  test('ignores a shrink within the threshold', async () => {
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(700)

    expect(listener.mock.calls).toEqual([[false], [false]])
  })

  test('debounces a burst of resizes into one report', async () => {
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)
    listener.mockClear()

    viewport.height = 600
    viewport.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(60)
    viewport.height = 500
    viewport.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(119)
    expect(listener).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(listener.mock.calls).toEqual([[true]])
  })

  test('reports closed on a fine pointer even when the viewport shrinks', async () => {
    stubCoarsePointer(false)
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(500)

    expect(listener.mock.calls).toEqual([[false], [false]])
  })

  test('raises the baseline when the viewport grows, so a later shrink measures from it', async () => {
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)

    shrinkTo(900)
    expect(listener).toHaveBeenLastCalledWith(false)

    shrinkTo(750)
    expect(listener).toHaveBeenLastCalledWith(true)
  })

  test('re-checks when the coarse pointer query changes, without a resize', async () => {
    const coarse_query = stubCoarsePointer(false)
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    stop = onKeyboard(listener)
    expect(listener.mock.calls).toEqual([[false]])

    viewport.height = 500
    coarse_query.matches = true
    coarse_query.dispatchEvent(new Event('change'))

    expect(listener.mock.calls).toEqual([[false], [true]])
  })

  test('stops listening to the coarse pointer query once unsubscribed', async () => {
    const coarse_query = stubCoarsePointer(false)
    const { onKeyboard } = await load(false)
    const listener = vi.fn()
    onKeyboard(listener)()

    coarse_query.matches = true
    coarse_query.dispatchEvent(new Event('change'))

    expect(listener.mock.calls).toEqual([[false]])
  })

  test('does nothing without a visualViewport', async () => {
    vi.stubGlobal('visualViewport', undefined)
    const coarse_query = stubCoarsePointer(true)
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()

    stop = onKeyboard(listener)
    coarse_query.dispatchEvent(new Event('change'))
    vi.advanceTimersByTime(120)
    stop()
    stop = undefined

    expect(listener).not.toHaveBeenCalled()
  })

  test('stops reporting once unsubscribed', async () => {
    const { onKeyboard } = await load(false)
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const listener = vi.fn()
    onKeyboard(listener)()
    listener.mockClear()

    shrinkTo(500)

    expect(listener).not.toHaveBeenCalled()
  })

  test('never touches the Capacitor keyboard plugin', async () => {
    const { onKeyboard } = await load(false)
    stop = onKeyboard(vi.fn())
    expect(Keyboard.addListener).not.toHaveBeenCalled()
  })
})

describe('onKeyboard in the app', () => {
  const root = () => document.documentElement.style.getPropertyValue('--keyboard-height')

  test('subscribes to keyboardWillShow and keyboardWillHide', async () => {
    const { onKeyboard } = await load(true)
    onKeyboard(vi.fn())
    expect(Keyboard.addListener.mock.calls.map(([event]) => event)).toEqual([
      'keyboardWillShow',
      'keyboardWillHide'
    ])
  })

  test('keyboardWillShow reports open and sets --keyboard-height', async () => {
    const { onKeyboard } = await load(true)
    const listener = vi.fn()
    onKeyboard(listener)

    keyboard_listeners.keyboardWillShow({ keyboardHeight: 336 })

    expect(listener.mock.calls).toEqual([[true]])
    expect(root()).toBe('336px')
  })

  test('keyboardWillHide reports closed and clears --keyboard-height', async () => {
    const { onKeyboard } = await load(true)
    const listener = vi.fn()
    onKeyboard(listener)

    keyboard_listeners.keyboardWillShow({ keyboardHeight: 336 })
    keyboard_listeners.keyboardWillHide()

    expect(listener.mock.calls).toEqual([[true], [false]])
    expect(root()).toBe('0px')
  })

  test('unsubscribing removes both listeners and clears --keyboard-height', async () => {
    const { onKeyboard } = await load(true)
    const stop = onKeyboard(vi.fn())
    keyboard_listeners.keyboardWillShow({ keyboardHeight: 336 })

    stop()
    await vi.waitFor(() => expect(remove).toHaveBeenCalledTimes(2))

    expect(root()).toBe('0px')
  })
})

describe('keyboardInset', () => {
  test('on the web, is the layout viewport height not covered by the visual viewport', async () => {
    vi.stubGlobal('visualViewport', makeViewport(500))
    vi.stubGlobal('innerHeight', 800)
    const { keyboardInset } = await load(false)

    expect(keyboardInset()).toBe(300)
  })

  test('on the web, accounts for the visual viewport scroll offset', async () => {
    const viewport = makeViewport(500)
    viewport.offsetTop = 100
    vi.stubGlobal('visualViewport', viewport)
    vi.stubGlobal('innerHeight', 800)
    const { keyboardInset } = await load(false)

    expect(keyboardInset()).toBe(200)
  })

  test('on the web, never goes negative', async () => {
    vi.stubGlobal('visualViewport', makeViewport(900))
    vi.stubGlobal('innerHeight', 800)
    const { keyboardInset } = await load(false)

    expect(keyboardInset()).toBe(0)
  })

  test('on the web, is 0 without a visualViewport', async () => {
    vi.stubGlobal('visualViewport', undefined)
    const { keyboardInset } = await load(false)

    expect(keyboardInset()).toBe(0)
  })

  test('in the app, reads --keyboard-height', async () => {
    document.documentElement.style.setProperty('--keyboard-height', '336px')
    const { keyboardInset } = await load(true)

    expect(keyboardInset()).toBe(336)
  })

  test('in the app, is 0 when --keyboard-height is unset', async () => {
    const { keyboardInset } = await load(true)

    expect(keyboardInset()).toBe(0)
  })
})

describe('onViewportResize', () => {
  test('fires on a window resize', async () => {
    vi.stubGlobal('visualViewport', makeViewport(800))
    const { onViewportResize } = await load(false)
    const listener = vi.fn()
    const stop = onViewportResize(listener)

    window.dispatchEvent(new Event('resize'))

    expect(listener).toHaveBeenCalledOnce()
    stop()
  })

  test('fires on a visual viewport resize', async () => {
    const viewport = makeViewport(800)
    vi.stubGlobal('visualViewport', viewport)
    const { onViewportResize } = await load(false)
    const listener = vi.fn()
    const stop = onViewportResize(listener)

    viewport.dispatchEvent(new Event('resize'))

    expect(listener).toHaveBeenCalledOnce()
    stop()
  })

  test('stops firing once unsubscribed', async () => {
    const viewport = makeViewport(800)
    vi.stubGlobal('visualViewport', viewport)
    const { onViewportResize } = await load(false)
    const listener = vi.fn()

    onViewportResize(listener)()
    window.dispatchEvent(new Event('resize'))
    viewport.dispatchEvent(new Event('resize'))

    expect(listener).not.toHaveBeenCalled()
  })

  test('unsubscribing detaches from the viewport it subscribed to, even after the global is swapped', async () => {
    const original = makeViewport(800)
    vi.stubGlobal('visualViewport', original)
    const { onViewportResize } = await load(false)
    const listener = vi.fn()
    const stop = onViewportResize(listener)

    vi.stubGlobal('visualViewport', makeViewport(800))
    stop()
    original.dispatchEvent(new Event('resize'))

    expect(listener).not.toHaveBeenCalled()
  })

  test('still fires on a window resize without a visualViewport', async () => {
    vi.stubGlobal('visualViewport', undefined)
    const { onViewportResize } = await load(false)
    const listener = vi.fn()
    const stop = onViewportResize(listener)

    window.dispatchEvent(new Event('resize'))

    expect(listener).toHaveBeenCalledOnce()
    stop()
  })
})
