import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const gsapMock = vi.hoisted(() => {
  const timelines = []
  const tweens = []
  const set = vi.fn()
  const killTweensOf = vi.fn()

  function timeline() {
    const state = { added: [], calls: [], positions: [] }
    const tl = {
      state,
      add: (child) => {
        state.added.push(child)
        return tl
      },
      call: (fn, params, position) => {
        state.calls.push(fn)
        state.positions.push(position)
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  function to(target, vars) {
    const tween = {
      kind: 'to',
      target,
      vars,
      callbacks: {},
      eventCallback: (name, fn) => {
        tween.callbacks[name] = fn
      }
    }
    vars.onUpdate?.()
    tweens.push(tween)
    return tween
  }

  return { timelines, tweens, set, killTweensOf, timeline, to }
})

vi.mock('gsap', () => ({
  gsap: {
    timeline: gsapMock.timeline,
    to: gsapMock.to,
    set: gsapMock.set,
    killTweensOf: gsapMock.killTweensOf
  }
}))

import { hideTrack, placeTrack, sweepTrack } from '@/utils/animations/score-track'

function el() {
  return document.createElement('div')
}

function legsOf(timeline) {
  return timeline.state.added
}

function moveFront(leg, at = leg.vars.at) {
  leg.target.at = at
  leg.callbacks.onUpdate()
  if (at === leg.vars.at) leg.callbacks.onComplete()
}

function sweepAll(timeline) {
  for (const leg of legsOf(timeline)) moveFront(leg)
  popAll(timeline)
}

function fill(from, to, is_anchored = false) {
  return { el: el(), from, to, is_anchored }
}

function mark(at, blocker = null, is_milestone = true) {
  return { el: el(), label: el(), at, blocker, is_milestone }
}

function hooks(onStop = vi.fn()) {
  return { onLand: vi.fn(), onStop }
}

function pops() {
  return gsapMock.tweens
    .filter((tween) => tween.kind === 'to' && tween.vars.scale === 1)
    .map((tween) => tween.target)
}

function fades() {
  return gsapMock.tweens
    .filter((tween) => tween.kind === 'to' && tween.vars.opacity === 0)
    .map((tween) => tween.target)
}

function popAll(timeline) {
  timeline.state.calls.at(-2)()
}

beforeEach(() => {
  gsapMock.timelines.length = 0
  gsapMock.tweens.length = 0
  gsapMock.set.mockClear()
  gsapMock.killTweensOf.mockClear()
})

describe('hideTrack', () => {
  test('empties the fills and hides the marks', () => {
    const fills = [el(), el()]
    const marks = [el()]

    hideTrack(fills, marks)

    expect(gsapMock.set).toHaveBeenCalledWith(fills, { width: '0%' })
    expect(gsapMock.set).toHaveBeenCalledWith(marks, { opacity: 0, scale: 0.15 })
  })
})

describe('placeTrack', () => {
  test('sets each fill to its full reach and hands the marks and labels back to their rest', () => {
    const base = el()
    const placed = mark(0.5)

    placeTrack([{ el: base, from: 0, to: 0.5, is_anchored: false }], [placed])

    expect(gsapMock.set).toHaveBeenCalledWith(base, { width: '50%' })
    expect(gsapMock.killTweensOf).toHaveBeenCalledWith([placed.el, placed.label])
    expect(gsapMock.set).toHaveBeenCalledWith([placed.el], { clearProps: 'transform,opacity' })
    expect(gsapMock.set).toHaveBeenCalledWith([placed.label], { clearProps: 'opacity' })
  })

  test('sets an anchored fill to its own stretch only', () => {
    const gap = fill(0.6, 1, true)

    placeTrack([gap], [])

    expect(gsapMock.set).toHaveBeenCalledWith(gap.el, { width: '40%' })
  })
})

describe('sweepTrack', () => {
  test('stops at each milestone and the score, ordered by position, flowing past the base end', () => {
    const rung = mark(0.6)
    const target = mark(0.4)
    const score = mark(0.8, null, false)

    const timeline = sweepTrack([fill(0, 0.5), fill(0.5, 0.8)], [rung, target, score], hooks())

    expect(legsOf(timeline).map((leg) => leg.vars.at)).toEqual([0.4, 0.6, 0.8])
  })

  test('sweeps on through the gap to the bar end, stopping at each milestone in it', () => {
    const rung = mark(0.75)
    const target = mark(1)

    const timeline = sweepTrack(
      [fill(0, 0.5), fill(0.5, 0.6), fill(0.6, 1, true)],
      [target, rung, mark(0.6, null, false)],
      hooks()
    )

    expect(legsOf(timeline).map((leg) => leg.vars.at)).toEqual([0.6, 0.75, 1])
  })

  test('ends at the score when there is no gap', () => {
    const timeline = sweepTrack([fill(0, 0.7), fill(0.7, 1)], [mark(0.8)], hooks())

    expect(legsOf(timeline).map((leg) => leg.vars.at)).toEqual([0.8, 1])
  })

  test('folds a milestone that sits on the score into one stop', () => {
    const timeline = sweepTrack([fill(0, 0.5), fill(0.5, 0.8)], [mark(0.8 + 1e-9)], hooks())

    expect(legsOf(timeline).map((leg) => leg.vars.at)).toEqual([0.8])
  })

  test('makes no stop of the base end on its own', () => {
    const timeline = sweepTrack([fill(0, 0.5), fill(0.5, 0.5)], [], hooks())

    expect(legsOf(timeline).map((leg) => leg.vars.at)).toEqual([0.5])
  })

  test('sweeps nothing with nothing to fill', () => {
    const timeline = sweepTrack([fill(0, 0)], [mark(1)], hooks())

    expect(legsOf(timeline)).toEqual([])
  })

  test('gives every leg the same duration at constant speed, whatever its distance', () => {
    const timeline = sweepTrack([fill(0, 0.9)], [mark(0.1), mark(0.8)], hooks())

    for (const leg of legsOf(timeline)) {
      expect(leg.vars).toMatchObject({ duration: 0.3, ease: 'none' })
    }
  })

  test('keeps the base and bonus on the front, each stopping at its own reach', () => {
    const base = fill(0, 0.5)
    const bonus = fill(0.5, 0.8)
    const timeline = sweepTrack([base, bonus], [], hooks())
    const [leg] = legsOf(timeline)

    moveFront(leg, 0.3)
    expect(gsapMock.set).toHaveBeenCalledWith(base.el, { width: '30%' })
    expect(gsapMock.set).toHaveBeenCalledWith(bonus.el, { width: '30%' })

    moveFront(leg, 0.7)
    expect(gsapMock.set).toHaveBeenCalledWith(base.el, { width: '50%' })
    expect(gsapMock.set).toHaveBeenCalledWith(bonus.el, { width: '70%' })
  })

  test('grows the gap from the score end only', () => {
    const gap = fill(0.5, 1, true)
    const timeline = sweepTrack([fill(0, 0.5), gap], [], hooks())
    const [leg] = legsOf(timeline)

    moveFront(leg, 0.25)
    expect(gsapMock.set).toHaveBeenCalledWith(gap.el, { width: '0%' })

    moveFront(leg, 0.75)
    expect(gsapMock.set).toHaveBeenCalledWith(gap.el, { width: '25%' })
  })

  test('climbs the chime one step per stop, through the score and on across the gap', () => {
    const onStop = vi.fn()
    const timeline = sweepTrack(
      [fill(0, 0.5), fill(0.5, 0.6), fill(0.6, 1, true)],
      [mark(1), mark(0.75), mark(0.6, null, false)],
      hooks(onStop)
    )
    const legs = legsOf(timeline)

    legs.forEach((leg, index) => {
      moveFront(leg)
      expect(onStop.mock.calls.at(-1)).toEqual([index])
    })
    expect(onStop).toHaveBeenCalledTimes(3)
  })

  test('chimes a stop only once its leg lands, after the mark there pops', () => {
    const target = mark(0.4)
    const onStop = vi.fn(() => expect(pops()).toEqual([target.el]))
    const timeline = sweepTrack([fill(0, 0.5)], [target], hooks(onStop))
    const [leg] = legsOf(timeline)

    moveFront(leg, 0.3)
    expect(onStop).not.toHaveBeenCalled()

    moveFront(leg)
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  test('pops each mark as the front passes it', () => {
    const near = mark(0.2)
    const far = mark(0.6)
    const timeline = sweepTrack([fill(0, 0.8)], [near, far], hooks())
    const [to_near, to_far] = legsOf(timeline)

    moveFront(to_near)
    expect(pops()).toEqual([near.el])

    moveFront(to_far, 0.5)
    expect(pops()).toEqual([near.el])

    moveFront(to_far)
    expect(pops()).toEqual([near.el, far.el])
  })

  test('pops a mark only once', () => {
    const once = mark(0.2)
    const timeline = sweepTrack([fill(0, 1)], [once], hooks())

    sweepAll(timeline)

    expect(pops()).toEqual([once.el])
  })

  test('pops a mark the front never reaches once the sweep ends', () => {
    const beyond = mark(0.9, null, false)
    const timeline = sweepTrack([fill(0, 0.5)], [beyond], hooks())

    for (const leg of legsOf(timeline)) moveFront(leg)
    expect(pops()).toEqual([])

    popAll(timeline)
    expect(pops()).toEqual([beyond.el])
  })

  test('pops a mark fast from small with a strong overshoot, opaque almost at once, then hands it back to its rest', () => {
    const popped = mark(0.5)
    const timeline = sweepTrack([], [popped], hooks())

    popAll(timeline)

    const [fade_in, pop] = gsapMock.tweens
    expect(fade_in.target).toBe(popped.el)
    expect(fade_in.vars).toMatchObject({ opacity: 1, duration: 0.05 })
    expect(pop.target).toBe(popped.el)
    expect(pop.vars).toMatchObject({
      scale: 1,
      duration: 0.25,
      ease: 'spring-strong',
      clearProps: 'transform,opacity'
    })
  })

  test('fades a shown label out once the mark it loses to pops', () => {
    const rung = mark(0.5)
    const score = mark(0.8, null, false)
    rung.blocker = score.el
    const timeline = sweepTrack([fill(0, 0.8)], [rung, score], hooks())
    const [to_rung, to_score] = legsOf(timeline)

    moveFront(to_rung)
    expect(fades()).toEqual([])

    moveFront(to_score)
    expect(fades()).toEqual([rung.label])
  })

  test('pops a mark with its label already hidden when it loses to one shown before it', () => {
    const target = mark(0.4)
    const rung = mark(0.5, target.el)
    const timeline = sweepTrack([fill(0, 0.8)], [target, rung], hooks())

    sweepAll(timeline)

    expect(gsapMock.set).toHaveBeenCalledWith(rung.label, { opacity: 0 })
    expect(pops()).toEqual([target.el, rung.el])
    expect(fades()).toEqual([])
  })

  test('lands once the last pop and fade have played out', () => {
    const sweep_hooks = hooks()
    const timeline = sweepTrack([], [], sweep_hooks)

    expect(timeline.state.calls.at(-1)).toBe(sweep_hooks.onLand)
    expect(timeline.state.positions.at(-1)).toBe('+=0.25')
  })
})
