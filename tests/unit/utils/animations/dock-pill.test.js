import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { sizedEl } from '@tests/helpers/sized-el'

const { mockPin, state } = vi.hoisted(() => ({
  mockPin: vi.fn(),
  state: { tl: null, options: null, resolveDone: null }
}))

vi.mock('@/utils/motion/driver', () => ({
  motion: (build, options) => (el) => {
    state.options = options
    state.tl = { fromTo: vi.fn(), to: vi.fn() }
    build(el, {
      tl: state.tl,
      duration: (value) => value / 1000,
      ease: (value) => `ease-${value}`
    })

    return {
      done: new Promise((resolve) => {
        state.resolveDone = resolve
      })
    }
  }
}))

vi.mock('@/utils/animations/pin-out-of-flow', () => ({ pinOutOfFlow: mockPin }))

import { dockPillKeyEnter, dockPillKeyLeave } from '@/utils/animations/dock-pill'

let pill
let keys

function buildPill({ pill_height = 100, keys_height = 80, row_gap = '10px' } = {}) {
  pill = sizedEl(pill_height)
  keys = sizedEl(keys_height)
  keys.style.display = 'flex'
  keys.style.flexDirection = 'column'
  keys.style.rowGap = row_gap
  pill.appendChild(keys)
  document.body.appendChild(pill)
}

function addKey(height = 30) {
  const el = sizedEl(height)
  keys.appendChild(el)
  return el
}

function fakeDrive() {
  let settle
  const driveHeight = vi.fn(() => ({
    settled: new Promise((resolve) => {
      settle = resolve
    })
  }))

  return { driveHeight, settle: () => settle() }
}

beforeEach(() => {
  mockPin.mockReset()
  state.tl = null
  state.options = null
})

afterEach(() => {
  pill?.remove()
  pill = undefined
})

describe('dockPillKeyEnter', () => {
  test('the first key in an empty group grows the pill from 0 to the keys height', () => {
    buildPill({ keys_height: 60 })
    const { driveHeight } = fakeDrive()
    const el = addKey()

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight).toHaveBeenCalledWith(60, {
      duration: 0.15,
      ease: 'ease-out',
      from: 0,
      handBack: true
    })
  })

  test('a key joining existing keys grows the pill from the height without it and the row gap', () => {
    buildPill({ keys_height: 120, row_gap: '10px' })
    addKey(30)
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight.mock.calls[0][1].from).toBe(120 - 40 - 10)
    expect(driveHeight.mock.calls[0][0]).toBe(120)
  })

  test('a sibling that is already leaving does not count as an existing key', () => {
    buildPill({ keys_height: 70 })
    const leaving = addKey(30)
    leaving.style.position = 'absolute'
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight.mock.calls[0][1].from).toBe(0)
  })

  test('a row gap that is not a length counts as no gap', () => {
    buildPill({ keys_height: 100, row_gap: 'normal' })
    addKey(30)
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight.mock.calls[0][1].from).toBe(60)
  })

  test('fades the key in from 0 to 1 and clears its inline style on completion', () => {
    buildPill()
    const { driveHeight } = fakeDrive()
    const el = addKey()

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(state.tl.fromTo).toHaveBeenCalledWith(
      el,
      { opacity: 0 },
      { opacity: 1, duration: 0.15, ease: 'ease-out' },
      0
    )
    expect(state.options).toEqual({ clearOnComplete: true })
  })

  test('signals done only after both the fade and the pill resize have finished', async () => {
    buildPill()
    const { driveHeight, settle } = fakeDrive()
    const done = vi.fn()
    const el = addKey()

    dockPillKeyEnter(driveHeight)(el, done)
    state.resolveDone()
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    settle()
    await flushPromises()
    expect(done).toHaveBeenCalledOnce()
  })
})

describe('dockPillKeyEnter — pill height', () => {
  test('from rest it drives from the height without the entering key and the row gap', () => {
    buildPill({ keys_height: 106, row_gap: '10px' })
    addKey(40)
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight).toHaveBeenCalledWith(106, {
      duration: 0.15,
      ease: 'ease-out',
      from: 56,
      handBack: true
    })
  })

  test('mid-resize it drives from the pill current height, not a guessed resting height', () => {
    buildPill({ pill_height: 75, keys_height: 106, row_gap: '10px' })
    pill.style.height = '75px'
    addKey(40)
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(driveHeight).toHaveBeenCalledWith(106, {
      duration: 0.15,
      ease: 'ease-out',
      from: 75,
      handBack: true
    })
  })

  test('the util leaves the inline height to the drive', () => {
    buildPill({ keys_height: 106 })
    addKey(40)
    const { driveHeight } = fakeDrive()
    const el = addKey(40)

    dockPillKeyEnter(driveHeight)(el, vi.fn())

    expect(pill.style.height).toBe('')
  })
})

describe('dockPillKeyLeave — pill width', () => {
  test('freezes the pill width while the leave runs', () => {
    buildPill({ pill_height: 66 })
    Object.defineProperty(pill, 'offsetWidth', { configurable: true, get: () => 66 })
    const { driveHeight } = fakeDrive()
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, vi.fn())

    expect(pill.style.width).toBe('66px')
  })

  test('keeps the width frozen until the fade settles too', async () => {
    buildPill()
    Object.defineProperty(pill, 'offsetWidth', { configurable: true, get: () => 66 })
    const { driveHeight, settle } = fakeDrive()
    const done = vi.fn()
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, done)
    settle()
    await flushPromises()

    expect(pill.style.width).toBe('66px')
    expect(done).not.toHaveBeenCalled()
  })

  test('clears the width once fade and drive have settled, then calls done', async () => {
    buildPill()
    Object.defineProperty(pill, 'offsetWidth', { configurable: true, get: () => 66 })
    const { driveHeight, settle } = fakeDrive()
    const widths_at_done = []
    const done = vi.fn(() => widths_at_done.push(pill.style.width))
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, done)
    settle()
    state.resolveDone()
    await flushPromises()

    expect(pill.style.width).toBe('')
    expect(done).toHaveBeenCalledOnce()
    expect(widths_at_done).toEqual([''])
  })
})

describe('dockPillKeyLeave — overlapping leaves on one pill', () => {
  function overlappingDrive() {
    let settle_previous
    let settle_latest
    const driveHeight = vi.fn(() => {
      settle_previous?.()

      return {
        settled: new Promise((resolve) => {
          settle_previous = resolve
          settle_latest = resolve
        })
      }
    })

    return { driveHeight, settleLatest: () => settle_latest() }
  }

  test('the first leave finishing keeps the width the second leave still holds', async () => {
    buildPill()
    Object.defineProperty(pill, 'offsetWidth', { configurable: true, get: () => 66 })
    const { driveHeight } = overlappingDrive()
    const done_a = vi.fn()
    const done_b = vi.fn()
    const key_a = addKey()
    const key_b = addKey()

    dockPillKeyLeave(driveHeight)(key_a, done_a)
    const finishFadeA = state.resolveDone
    dockPillKeyLeave(driveHeight)(key_b, done_b)

    finishFadeA()
    await flushPromises()

    expect(done_a).toHaveBeenCalledOnce()
    expect(done_b).not.toHaveBeenCalled()
    expect(pill.style.width).toBe('66px')
  })

  test('the last leave finishing clears the width and calls its done', async () => {
    buildPill()
    Object.defineProperty(pill, 'offsetWidth', { configurable: true, get: () => 66 })
    const { driveHeight, settleLatest } = overlappingDrive()
    const done_a = vi.fn()
    const done_b = vi.fn()
    const key_a = addKey()
    const key_b = addKey()

    dockPillKeyLeave(driveHeight)(key_a, done_a)
    const finishFadeA = state.resolveDone
    dockPillKeyLeave(driveHeight)(key_b, done_b)
    const finishFadeB = state.resolveDone

    finishFadeA()
    await flushPromises()
    finishFadeB()
    settleLatest()
    await flushPromises()

    expect(done_b).toHaveBeenCalledOnce()
    expect(pill.style.width).toBe('')
  })
})

describe('dockPillKeyLeave', () => {
  test('shrinks the pill from its current height to the height of the keys that remain', () => {
    buildPill({ pill_height: 140, keys_height: 90 })
    const { driveHeight } = fakeDrive()
    addKey(30)
    const el = addKey(40)
    mockPin.mockImplementation((node) => {
      node.style.position = 'absolute'
    })

    dockPillKeyLeave(driveHeight)(el, vi.fn())

    expect(driveHeight).toHaveBeenCalledWith(90, {
      duration: 0.15,
      ease: 'ease-in',
      from: 140,
      handBack: true
    })
  })

  test('the last key leaving collapses the pill to 0', () => {
    buildPill({ pill_height: 80, keys_height: 80 })
    const { driveHeight } = fakeDrive()
    const el = addKey(40)
    mockPin.mockImplementation((node) => {
      node.style.position = 'absolute'
    })

    dockPillKeyLeave(driveHeight)(el, vi.fn())

    expect(driveHeight.mock.calls[0][0]).toBe(0)
    expect(driveHeight.mock.calls[0][1].from).toBe(80)
  })

  test('makes the leaving key inert and pins it out of flow, frozen', () => {
    buildPill()
    const { driveHeight } = fakeDrive()
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, vi.fn())

    expect(el.inert).toBe(true)
    expect(mockPin).toHaveBeenCalledWith(el, { freeze: true })
  })

  test('fades the key out and snaps to completion if interrupted', () => {
    buildPill()
    const { driveHeight } = fakeDrive()
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, vi.fn())

    expect(state.tl.to).toHaveBeenCalledWith(el, { opacity: 0, duration: 0.15, ease: 'ease-in' })
    expect(state.options).toEqual({ interrupt: 'snap-complete' })
  })

  test('signals done only after both the fade and the pill resize have finished', async () => {
    buildPill()
    const { driveHeight, settle } = fakeDrive()
    const done = vi.fn()
    const el = addKey()

    dockPillKeyLeave(driveHeight)(el, done)
    settle()
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    state.resolveDone()
    await flushPromises()
    expect(done).toHaveBeenCalledOnce()
  })
})
