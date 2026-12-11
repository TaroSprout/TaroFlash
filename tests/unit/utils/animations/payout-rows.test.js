import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { timelines, makeTimeline, mockSet } = vi.hoisted(() => {
  const timelines = []

  function makeTimeline() {
    const state = { tweens: [], sets: [], calls: [] }
    const tl = {
      state,
      to: (target, vars, position) => {
        state.tweens.push({ target, vars, position })
        return tl
      },
      set: (target, vars, position) => {
        state.sets.push({ target, vars, position })
        return tl
      },
      call: (fn, params, position) => {
        state.calls.push({ fn, params, position })
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  return { timelines, makeTimeline, mockSet: vi.fn() }
})

vi.mock('gsap', () => ({
  gsap: {
    timeline: () => makeTimeline(),
    set: mockSet
  }
}))

import { dealRows, hideRows, restRows } from '@/utils/animations/payout-rows'

function rows(count) {
  return Array.from({ length: count }, () => document.createElement('li'))
}

beforeEach(() => {
  timelines.length = 0
  mockSet.mockClear()
})

describe('hideRows', () => {
  test('sets every row transparent and lowered', () => {
    const els = rows(2)

    hideRows(els)

    expect(mockSet).toHaveBeenCalledWith(els, { opacity: 0, y: 16 })
  })
})

describe('restRows', () => {
  test('hands every row back to its rest', () => {
    const els = rows(2)

    restRows(els)

    expect(mockSet).toHaveBeenCalledWith(els, { clearProps: 'transform,opacity' })
  })
})

describe('dealRows', () => {
  test('springs each row up into place, one stagger apart', () => {
    const els = rows(3)

    const timeline = dealRows(els, vi.fn())

    expect(timeline.state.tweens.map((tween) => tween.target)).toEqual(els)
    expect(timeline.state.tweens.map((tween) => tween.position)).toEqual([0, 0.12, 0.24])
    expect(timeline.state.tweens[0].vars).toEqual({
      y: 0,
      opacity: 1,
      duration: 0.5,
      ease: 'spring'
    })
  })

  test('reports each row as it starts to arrive', () => {
    const onArrive = vi.fn()

    const timeline = dealRows(rows(2), onArrive)

    expect(timeline.state.calls.map((call) => [call.params, call.position])).toEqual([
      [[0], 0],
      [[1], 0.12]
    ])
    expect(timeline.state.calls.every((call) => call.fn === onArrive)).toBe(true)
  })

  test('hands the rows back to their stylesheet rest once dealt', () => {
    const els = rows(2)

    const timeline = dealRows(els, vi.fn())

    expect(timeline.state.sets.at(-1)).toEqual({
      target: els,
      vars: { clearProps: 'transform,opacity' },
      position: undefined
    })
  })
})
