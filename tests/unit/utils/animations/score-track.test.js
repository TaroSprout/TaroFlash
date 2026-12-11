import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const gsapMock = vi.hoisted(() => {
  const timelines = []
  const tweens = []
  const set = vi.fn()

  function timeline() {
    const state = { added: [], calls: [] }
    const tl = {
      state,
      add: (child) => {
        state.added.push(child)
        return tl
      },
      call: (fn) => {
        state.calls.push(fn)
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  function fromTo(target, from, to) {
    const tween = {
      kind: 'fromTo',
      target,
      from,
      to,
      ratio: 0,
      callbacks: {},
      eventCallback: (name, fn) => {
        tween.callbacks[name] = fn
      }
    }
    to.onUpdate?.()
    tweens.push(tween)
    return tween
  }

  function to(target, vars) {
    const tween = { kind: 'to', target, vars }
    tweens.push(tween)
    return tween
  }

  return { timelines, tweens, set, timeline, fromTo, to }
})

vi.mock('gsap', () => ({
  gsap: {
    timeline: gsapMock.timeline,
    fromTo: gsapMock.fromTo,
    to: gsapMock.to,
    set: gsapMock.set
  }
}))

import { hideTrack, placeTrack, sweepTrack } from '@/utils/animations/score-track'

function el() {
  return document.createElement('div')
}

function front(tween, ratio) {
  tween.ratio = ratio
  tween.callbacks.onUpdate()
}

function pops() {
  return gsapMock.tweens.filter((tween) => tween.kind === 'to').map((tween) => tween.target)
}

beforeEach(() => {
  gsapMock.timelines.length = 0
  gsapMock.tweens.length = 0
  gsapMock.set.mockClear()
})

describe('hideTrack', () => {
  test('empties the fills and hides the marks', () => {
    const fills = [el(), el()]
    const marks = [el()]

    hideTrack(fills, marks)

    expect(gsapMock.set).toHaveBeenCalledWith(fills, { width: '0%' })
    expect(gsapMock.set).toHaveBeenCalledWith(marks, { opacity: 0, scale: 0.4 })
  })
})

describe('placeTrack', () => {
  test('sets each fill to its full reach and hands the marks back to their rest', () => {
    const base = el()
    const marks = [el()]

    placeTrack([{ el: base, from: 0, to: 0.5 }], marks)

    expect(gsapMock.set).toHaveBeenCalledWith(base, { width: '50%' })
    expect(gsapMock.set).toHaveBeenCalledWith(marks, { clearProps: 'transform,opacity' })
  })
})

describe('sweepTrack', () => {
  test('sweeps the base from empty, then grows the bonus out of the base end', () => {
    const base = el()
    const bonus = el()

    const timeline = sweepTrack(
      [
        { el: base, from: 0, to: 0.4 },
        { el: bonus, from: 0.4, to: 0.6 }
      ],
      []
    )

    const [base_sweep, bonus_sweep] = timeline.state.added
    expect(base_sweep.target).toBe(base)
    expect(base_sweep.from).toEqual({ width: '0%' })
    expect(base_sweep.to.width).toBe('40%')
    expect(bonus_sweep.target).toBe(bonus)
    expect(bonus_sweep.from).toEqual({ width: '40%' })
    expect(bonus_sweep.to.width).toBe('60%')
  })

  test('skips a fill with nothing to sweep', () => {
    const timeline = sweepTrack(
      [
        { el: el(), from: 0, to: 0.4 },
        { el: el(), from: 0.4, to: 0.4 }
      ],
      []
    )

    expect(timeline.state.added).toHaveLength(1)
  })

  test('pops each mark as the fill front passes it', () => {
    const near = el()
    const far = el()
    const timeline = sweepTrack(
      [{ el: el(), from: 0, to: 0.8 }],
      [
        { el: near, at: 0.2 },
        { el: far, at: 0.6 }
      ]
    )
    const [sweep] = timeline.state.added

    front(sweep, 0.5)
    expect(pops()).toEqual([near])

    front(sweep, 1)
    expect(pops()).toEqual([near, far])
  })

  test('pops a mark only once', () => {
    const mark = el()
    const timeline = sweepTrack([{ el: el(), from: 0, to: 1 }], [{ el: mark, at: 0.2 }])
    const [sweep] = timeline.state.added

    front(sweep, 0.5)
    front(sweep, 1)

    expect(pops()).toEqual([mark])
  })

  test('pops a mark the fill never reaches once the sweep ends', () => {
    const beyond = el()
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.5 }], [{ el: beyond, at: 0.9 }])
    const [sweep] = timeline.state.added

    front(sweep, 1)
    expect(pops()).toEqual([])

    timeline.state.calls.at(-1)()
    expect(pops()).toEqual([beyond])
  })

  test('springs a mark into place and hands it back to its rest', () => {
    const mark = el()
    const timeline = sweepTrack([], [{ el: mark, at: 0.5 }])

    timeline.state.calls.at(-1)()

    const [pop] = gsapMock.tweens
    expect(pop.vars).toMatchObject({
      opacity: 1,
      scale: 1,
      ease: 'spring',
      clearProps: 'transform,opacity'
    })
  })
})
