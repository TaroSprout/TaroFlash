import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'

const { tweens, mockTo, mockFromTo } = vi.hoisted(() => {
  const tweens = []
  function record(kind, target, from, vars) {
    const tween = { kind, target, from, vars }
    tweens.push(tween)
    return tween
  }
  return {
    tweens,
    mockTo: vi.fn((target, vars) => record('to', target, undefined, vars)),
    mockFromTo: vi.fn((target, from, vars) => record('fromTo', target, from, vars))
  }
})

vi.mock('gsap', () => ({ gsap: { to: mockTo, fromTo: mockFromTo } }))

import { tabSlideEnter, tabSlideLeave } from '@/utils/animations/tab-slide'
import { sizedEl } from '@tests/helpers/sized-el'

const makeEl = (scroll_height = 200) => sizedEl(scroll_height, 'scrollHeight')

const makeWrapper = (offset_height = 400) => sizedEl(offset_height)

const noWrapper = () => ref(undefined)

function makeDriveHeight() {
  let resolveSettled
  const settled = new Promise((resolve) => {
    resolveSettled = resolve
  })
  const driveHeight = vi.fn(() => ({ settled, cancel: vi.fn() }))
  return { driveHeight, resolveSettled }
}

beforeEach(() => {
  vi.clearAllMocks()
  tweens.length = 0
})

describe('tabSlideEnter — forward', () => {
  test('slides in on the x-axis while fading up', () => {
    const { driveHeight } = makeDriveHeight()
    tabSlideEnter(ref('forward'), noWrapper(), driveHeight)(makeEl())

    const { from, vars: to } = tweens[0]
    expect(from.x).toBeGreaterThan(0)
    expect(from.opacity).toBe(0)
    expect(to).toMatchObject({ x: 0, opacity: 1 })
  })
})

describe('tabSlideEnter — back', () => {
  test('fades in without any x slide', () => {
    const { driveHeight } = makeDriveHeight()
    tabSlideEnter(ref('back'), noWrapper(), driveHeight)(makeEl())

    const { from, vars: to } = tweens[0]
    expect(from).toEqual({ opacity: 0 })
    expect(to).toMatchObject({ opacity: 1 })
    expect(from.x).toBeUndefined()
  })
})

describe('tabSlideLeave — forward', () => {
  test('fades out with no x slide', () => {
    tabSlideLeave(ref('forward'), noWrapper())(makeEl())

    const { vars } = tweens[0]
    expect(vars.opacity).toBe(0)
    expect(vars.x).toBeUndefined()
  })
})

describe('tabSlideLeave — back', () => {
  test('slides to the right while fading out', () => {
    tabSlideLeave(ref('back'), noWrapper())(makeEl())

    const { vars } = tweens[0]
    expect(vars.x).toBeGreaterThan(0)
    expect(vars.opacity).toBe(0)
  })
})

describe('tab-slide — wrapper height', () => {
  test('freezes the wrapper to its current offsetHeight on leave', () => {
    const wrapper = makeWrapper(350)

    tabSlideLeave(ref('forward'), ref(wrapper))(makeEl())

    expect(wrapper.style.height).toBe('350px')
  })

  test('drives the wrapper height via the injected driveHeight with the entering scrollHeight and resolved timing', () => {
    const wrapper = makeWrapper(400)
    wrapper.style.height = '400px'
    const { driveHeight } = makeDriveHeight()

    tabSlideEnter(ref('forward'), ref(wrapper), driveHeight)(makeEl(220))

    expect(driveHeight).toHaveBeenCalledWith(220, {
      duration: 0.2,
      ease: 'out',
      handBack: true
    })
  })

  test('leaves the inline height in place once the driver settles', async () => {
    const wrapper = makeWrapper(400)
    wrapper.style.height = '400px'
    const { driveHeight, resolveSettled } = makeDriveHeight()

    tabSlideEnter(ref('forward'), ref(wrapper), driveHeight)(makeEl(220))
    resolveSettled()
    await flushPromises()

    expect(wrapper.style.height).toBe('400px')
  })
})
