import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { useKeyboard } from '@/game/input'
import { pressKey } from '@tests/helpers/keyboard'
import { withSetup } from '@tests/helpers/mount-composable'

const KEYS = [
  [' ', 'flip'],
  ['ArrowRight', 'pass'],
  ['ArrowLeft', 'fail']
]
const MODIFIERS = ['ctrlKey', 'altKey', 'metaKey', 'shiftKey']

let offered, ran, unmount

function studying(onRun) {
  const run = {
    flip: () => onRun('flip'),
    pass: () => onRun('pass'),
    fail: () => onRun('fail')
  }

  return { kind: 'studying', run }
}

function expectLeftToBrowser(options) {
  const events = KEYS.map(([key]) => pressKey(key, options))

  expect(ran).not.toHaveBeenCalled()
  expect(events.map((event) => event.defaultPrevented)).toEqual([false, false, false])
}

beforeEach(() => {
  ran = vi.fn()
  offered = studying(ran)
  unmount = withSetup(() => useKeyboard(() => offered)).unmount
})

afterEach(() => {
  unmount()
  document.body.innerHTML = ''
})

describe('useKeyboard while studying', () => {
  test.each(KEYS)('“%s” runs %s once, and keeps the press from the browser', (key, action) => {
    const event = pressKey(key)

    expect(ran.mock.calls).toEqual([[action]])
    expect(event.defaultPrevented).toBe(true)
  })

  test.each(KEYS)('“%s” held down runs nothing more, and never scrolls', (key, action) => {
    pressKey(key)

    const repeated = pressKey(key, { repeat: true })

    expect(ran.mock.calls).toEqual([[action]])
    expect(repeated.defaultPrevented).toBe(true)
  })

  test.each(MODIFIERS)('leaves every key pressed with %s to the browser', (modifier) => {
    expectLeftToBrowser({ [modifier]: true })
  })

  test.each(['input', 'textarea'])('leaves every key to a focused %s', (tag) => {
    const field = document.createElement(tag)
    document.body.append(field)
    field.focus()

    expect(document.activeElement).toBe(field)
    expectLeftToBrowser()
  })

  test('leaves a key with no action to the browser', () => {
    const event = pressKey('ArrowUp')

    expect(ran).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })
})

describe('useKeyboard', () => {
  test('leaves every key to the browser when nothing is offered', () => {
    offered = null

    expectLeftToBrowser()
  })

  test('runs the actions offered at the moment of the press', () => {
    const latest = vi.fn()
    pressKey(' ')
    offered = studying(latest)

    pressKey('ArrowRight')

    expect(ran.mock.calls).toEqual([['flip']])
    expect(latest.mock.calls).toEqual([['pass']])
  })

  test('stops listening once unmounted', () => {
    unmount()

    expectLeftToBrowser()
  })
})
