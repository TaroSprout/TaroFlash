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

  return { timelines, tweens, set, killTweensOf, timeline, fromTo, to }
})

vi.mock('gsap', () => ({
  gsap: {
    timeline: gsapMock.timeline,
    fromTo: gsapMock.fromTo,
    to: gsapMock.to,
    set: gsapMock.set,
    killTweensOf: gsapMock.killTweensOf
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

function mark(at, blocker = null, is_milestone = true) {
  return { el: el(), label: el(), at, blocker, is_milestone }
}

function hooks(onMilestone = vi.fn()) {
  return { onLand: vi.fn(), onMilestone }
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

    placeTrack([{ el: base, from: 0, to: 0.5 }], [placed])

    expect(gsapMock.set).toHaveBeenCalledWith(base, { width: '50%' })
    expect(gsapMock.killTweensOf).toHaveBeenCalledWith([placed.el, placed.label])
    expect(gsapMock.set).toHaveBeenCalledWith([placed.el], { clearProps: 'transform,opacity' })
    expect(gsapMock.set).toHaveBeenCalledWith([placed.label], { clearProps: 'opacity' })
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
      [],
      hooks()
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
      [],
      hooks()
    )

    expect(timeline.state.added).toHaveLength(1)
  })

  test('pops each mark as the fill front passes it', () => {
    const near = mark(0.2)
    const far = mark(0.6)
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.8 }], [near, far], hooks())
    const [sweep] = timeline.state.added

    front(sweep, 0.5)
    expect(pops()).toEqual([near.el])

    front(sweep, 1)
    expect(pops()).toEqual([near.el, far.el])
  })

  test('pops a mark only once', () => {
    const once = mark(0.2)
    const timeline = sweepTrack([{ el: el(), from: 0, to: 1 }], [once], hooks())
    const [sweep] = timeline.state.added

    front(sweep, 0.5)
    front(sweep, 1)

    expect(pops()).toEqual([once.el])
  })

  test('pops a mark the fill never reaches once the sweep ends', () => {
    const beyond = mark(0.9)
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.5 }], [beyond], hooks())
    const [sweep] = timeline.state.added

    front(sweep, 1)
    expect(pops()).toEqual([])

    popAll(timeline)
    expect(pops()).toEqual([beyond.el])
  })

  test('pops a mark from small with a strong overshoot, fading it in fast, then hands it back to its rest', () => {
    const popped = mark(0.5)
    const timeline = sweepTrack([], [popped], hooks())

    popAll(timeline)

    const [fade_in, pop] = gsapMock.tweens
    expect(fade_in.target).toBe(popped.el)
    expect(fade_in.vars).toMatchObject({ opacity: 1, duration: 0.1 })
    expect(pop.target).toBe(popped.el)
    expect(pop.vars).toMatchObject({
      scale: 1,
      ease: 'spring-strong',
      clearProps: 'transform,opacity'
    })
  })

  test('climbs the milestone sound one step per milestone, in the order the fill passes them', () => {
    const onMilestone = vi.fn()
    const target = mark(0.4)
    const rung = mark(0.6)
    const score = mark(0.7, null, false)
    const timeline = sweepTrack(
      [{ el: el(), from: 0, to: 0.7 }],
      [target, rung, score],
      hooks(onMilestone)
    )
    const [sweep] = timeline.state.added

    front(sweep, 0.6)
    expect(onMilestone.mock.calls).toEqual([[0]])

    front(sweep, 1)
    popAll(timeline)
    expect(onMilestone.mock.calls).toEqual([[0], [1]])
  })

  test('plays the milestone sound on the pop of its own mark', () => {
    const onMilestone = vi.fn(() => expect(pops()).toEqual([target.el]))
    const target = mark(0.4)
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.5 }], [target], hooks(onMilestone))
    const [sweep] = timeline.state.added

    front(sweep, 1)

    expect(onMilestone).toHaveBeenCalledTimes(1)
  })

  test('fades a shown label out once the mark it loses to pops', () => {
    const rung = mark(0.5)
    const score = mark(0.8)
    rung.blocker = score.el
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.8 }], [rung, score], hooks())
    const [sweep] = timeline.state.added

    front(sweep, 0.7)
    expect(fades()).toEqual([])

    front(sweep, 1)
    expect(fades()).toEqual([rung.label])
  })

  test('pops a mark with its label already hidden when it loses to one shown before it', () => {
    const target = mark(0.4)
    const rung = mark(0.5, target.el)
    const timeline = sweepTrack([{ el: el(), from: 0, to: 0.8 }], [target, rung], hooks())
    const [sweep] = timeline.state.added

    front(sweep, 1)

    expect(gsapMock.set).toHaveBeenCalledWith(rung.label, { opacity: 0 })
    expect(pops()).toEqual([target.el, rung.el])
    expect(fades()).toEqual([])
  })

  test('lands once the last pop and fade have played out', () => {
    const sweep_hooks = hooks()
    const timeline = sweepTrack([], [], sweep_hooks)

    expect(timeline.state.calls.at(-1)).toBe(sweep_hooks.onLand)
    expect(timeline.state.positions.at(-1)).toBe('+=0.45')
  })
})
