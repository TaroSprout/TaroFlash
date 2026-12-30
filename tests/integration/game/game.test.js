import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { SAMPLE_CARDS } from '@/game/dev/sample-cards'
import SampleRound from '@/game/dev/sample-round.vue'
import { sampleRun } from '@/game/dev/sample-run'
import GameComponent from '@/game/game.vue'
import { dealFrom, openRun } from '@/game/session/run'
import { t } from '@/i18n'
import { createLayoutContext } from '@/layout-context'
import { registerMotionEases } from '@/utils/motion/eases'
import { formatCount } from '@/utils/number'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { pointerDown } from '@tests/helpers/pointer'
import { Game } from '@tests/support/game/game'

const Label = {
  props: ['name'],
  render() {
    return h('span', this.name)
  }
}

const START = { at: 'start' }
const TABLE = { at: 'table' }
const BOX = { at: 'box', box_id: 'spanish' }
const SESSION = { at: 'session', box_id: 'spanish' }
const HOME = { x: 100, y: 200, tilt: 0, scale: 1 }
const AWAY = { x: 300, y: 400, tilt: 10, scale: 0.5 }
const FIRST_CARD = 'Capital of Japan'

let game, stage, measureScreen

function objectAt(id, placement, options) {
  const placed = { ...placement, depth: 0 }

  return { id, component: Label, props: { name: id }, placement: placed, ...options }
}

function sceneOf(objects, onDrawn) {
  return { arrangement: shallowRef(objects), onDrawn }
}

function actionOf(label, onPress = vi.fn()) {
  return { label, spot: HOME, onPress }
}

function offering(action, objects = []) {
  return { ...sceneOf(objects), action }
}

function lineOf(text) {
  return { thoughts: [[{ text }]], over: HOME.x }
}

function saying(line, objects = []) {
  return { ...sceneOf(objects), line }
}

function mountStage(Host) {
  game = Game.mount_within(Host, { attachTo: document.body })
  stage = game.stage
}

function openGame(opens_at, scenes) {
  const openScene = (place, goTo) => scenes[place.at]?.(goTo) ?? null

  mountStage(() => h(GameComponent, { opens_at, openScene }))
}

function openMeasured(opens_at, scenes) {
  measureScreen()
  openGame(opens_at, scenes)
}

function tap(name) {
  vi.advanceTimersByTime(1)
  pointerDown(stage.object(name)).up()

  return nextTick()
}

async function swipe(name, dx) {
  vi.advanceTimersByTime(1)
  const pointer = pointerDown(stage.object(name))
  pointer.move({ x: dx, y: 0 })
  pointer.up()

  await nextTick()
}

async function startSampleRound() {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const [{ animal }] = openRun().dealt
  const name = t(`animal-card.${animal}.name`)
  mountStage(SampleRound)
  measureScreen()
  await nextTick()

  await tap(name)
  await game.controls.action.trigger('click')

  return name
}

async function playSampleRound(dx) {
  const name = await startSampleRound()

  for (const { front_text } of SAMPLE_CARDS) {
    expect(game.controls.action.exists).toBe(false)
    await swipe(front_text, dx)
  }

  return name
}

function doorTo(place, goTo, placement = HOME) {
  return objectAt('door', placement, { onTap: () => goTo(place) })
}

function doorsBetween(table, box) {
  return {
    table: (goTo) => sceneOf([doorTo(BOX, goTo), ...table]),
    box: (goTo) => sceneOf([doorTo(TABLE, goTo, AWAY), ...box])
  }
}

function setOff(onStart) {
  return { to: 'away', duration: 0.1, ease: 'none', delay: 0.02, onStart }
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const measurer = {
    start: (report) => {
      measureScreen = () => report(measurementOf(400, {}, { viewport_height: 800 }))
    },
    stop: vi.fn()
  }
  createLayoutContext(measurer)
})

afterEach(() => {
  game.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('going to another place', () => {
  test('keeps the same stage, and moves what is in both places from where it was', async () => {
    openMeasured(TABLE, doorsBetween([], []))
    const table = stage.root.element
    const door = stage.object('door')

    await tap('door')

    const [move] = stage.moves_of('door')
    expect(stage.root.element).toBe(table)
    expect(stage.object('door')).toBe(door)
    expect(stage.pose_of('door')).toEqual(HOME)
    move.progress(1)
    expect(stage.pose_of('door')).toEqual(AWAY)
  })

  test('mid-move, turns an object around from where it has got to', async () => {
    openMeasured(TABLE, doorsBetween([], []))
    await tap('door')
    stage.moves_of('door')[0].progress(0.5)
    const midway = stage.pose_of('door')

    await tap('door')

    const moves = stage.moves_of('door')
    expect(midway.x).toBeGreaterThan(HOME.x)
    expect(moves).toHaveLength(1)
    expect(stage.pose_of('door')).toEqual(midway)
    moves[0].progress(1)
    expect(stage.pose_of('door')).toEqual(HOME)
  })

  test('takes away what stayed behind, and has what is new already in place', async () => {
    openMeasured(TABLE, doorsBetween([objectAt('pouch', HOME)], [objectAt('book', AWAY)]))
    expect(stage.order).toEqual(['door', 'pouch'])

    await tap('door')

    expect(stage.order).toEqual(['door', 'book'])
    expect(stage.pose_of('book')).toEqual(AWAY)
    expect(stage.moves_of('book')).toEqual([])
  })

  test('stops the place left behind from moving anything', async () => {
    const left = sceneOf([])
    const scenes = doorsBetween([], [])
    openMeasured(TABLE, {
      ...scenes,
      table: (goTo) => {
        left.arrangement.value = [doorTo(BOX, goTo)]
        return left
      }
    })
    await tap('door')
    stage.moves_of('door')[0].progress(1)

    left.arrangement.value = [objectAt('door', HOME), objectAt('pouch', HOME)]
    await nextTick()

    expect(stage.order).toEqual(['door'])
    expect(stage.pose_of('door')).toEqual(AWAY)
    expect(stage.moves_of('door')).toEqual([])
  })

  test('silences the cue of an object that left before setting off', async () => {
    const leaving = vi.fn()
    const staying = vi.fn()
    const table = sceneOf([])
    const scenes = {
      table: (goTo) => {
        table.arrangement.value = [doorTo(BOX, goTo), objectAt('a', HOME), objectAt('b', HOME)]
        return table
      },
      box: () => sceneOf([objectAt('b', AWAY, { journey: setOff(staying) })])
    }
    openMeasured(TABLE, scenes)
    const [door] = table.arrangement.value
    const journey = setOff(leaving)
    table.arrangement.value = [door, objectAt('a', AWAY, { journey }), objectAt('b', HOME)]
    await nextTick()

    await tap('door')
    await vi.waitFor(() => expect(staying).toHaveBeenCalledTimes(1))

    expect(leaving).not.toHaveBeenCalled()
  })

  test('to one with nothing made for it shows an empty table that can be left again', async () => {
    const warn = vi.spyOn(console, 'warn')
    let leave
    const table = (goTo) => {
      leave = goTo
      return sceneOf([doorTo(BOX, goTo)])
    }
    openMeasured(TABLE, { table })

    await tap('door')
    expect(stage.exists).toBe(true)
    expect(stage.order).toEqual([])

    leave(TABLE)
    await nextTick()
    expect(stage.order).toEqual(['door'])
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('the layers', () => {
  test('are the cloth, then the objects, then the controls', () => {
    openMeasured(TABLE, doorsBetween([], []))

    expect(game.layers).toEqual(['cloth', 'game-stage', 'game-controls'])
  })

  test('keep the same cloth in another place', async () => {
    openMeasured(TABLE, doorsBetween([], []))
    const cloth = game.cloth.root.element

    await tap('door')

    expect(game.cloth.root.element).toBe(cloth)
  })

  test('show the pouch only for as long as the user is in a session', async () => {
    openMeasured(TABLE, {
      table: (goTo) => sceneOf([doorTo(SESSION, goTo)]),
      session: (goTo) => sceneOf([doorTo(TABLE, goTo)])
    })
    expect(game.controls.pouch.exists).toBe(false)

    await tap('door')
    expect(game.controls.pouch.exists).toBe(true)

    await tap('door')
    expect(game.controls.pouch.exists).toBe(false)
  })

  test('show only cloth when the app opens with nothing made yet', () => {
    const warn = vi.spyOn(console, 'warn')
    openMeasured(START, {})

    expect(game.cloth.exists).toBe(true)
    expect(stage.order).toEqual([])
    expect(game.controls.pouch.exists).toBe(false)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('the action a place offers', () => {
  test('is on screen for as long as the place offers it', async () => {
    const action = shallowRef(null)
    openMeasured(TABLE, { table: () => offering(action) })
    expect(stage.exists).toBe(true)
    expect(game.controls.action.exists).toBe(false)

    action.value = actionOf('Collect')
    await nextTick()
    expect(game.controls.action.label.text()).toBe('Collect')

    action.value = null
    await nextTick()
    expect(game.controls.action.exists).toBe(false)
  })

  test('goes with the place, even if the place left behind offers it again', async () => {
    const action = shallowRef(null)
    const table = (goTo) => {
      action.value = actionOf('Collect', () => goTo(BOX))
      return offering(action)
    }
    openMeasured(TABLE, { table })

    await game.controls.action.trigger('click')
    expect(stage.exists).toBe(true)
    expect(game.controls.action.exists).toBe(false)

    action.value = actionOf('Leave')
    await nextTick()
    expect(game.controls.action.exists).toBe(false)
  })

  test('gives way to the next place’s own', async () => {
    const onPress = vi.fn()
    openMeasured(TABLE, {
      table: (goTo) => offering(shallowRef(actionOf('Collect', () => goTo(BOX)))),
      box: () => offering(shallowRef(actionOf('Leave', onPress)))
    })

    await game.controls.action.trigger('click')
    expect(game.controls.action.label.text()).toBe('Leave')
    expect(onPress).not.toHaveBeenCalled()

    await game.controls.action.trigger('click')
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})

describe('the line a place offers', () => {
  test('is in the bubble for as long as the place offers it', async () => {
    const line = shallowRef(null)
    openMeasured(TABLE, { table: () => saying(line) })
    expect(stage.exists).toBe(true)
    expect(game.controls.bubble.exists).toBe(false)

    line.value = lineOf('It got 120.')
    await nextTick()
    expect(game.controls.bubble.text()).toBe('It got 120.')

    line.value = null
    await nextTick()
    expect(game.controls.bubble.exists).toBe(false)
  })

  test('goes with the place, even if the place left behind offers it again', async () => {
    const line = shallowRef(lineOf('It got 120.'))
    openMeasured(TABLE, { table: (goTo) => saying(line, [doorTo(BOX, goTo)]) })
    expect(game.controls.bubble.exists).toBe(true)

    await tap('door')
    expect(stage.exists).toBe(true)
    expect(game.controls.bubble.exists).toBe(false)

    line.value = lineOf('It got 300.')
    await nextTick()
    expect(game.controls.bubble.exists).toBe(false)
  })
})

describe('opening a place', () => {
  test('straight away has everything settled', () => {
    openMeasured(BOX, doorsBetween([], [objectAt('book', HOME)]))

    expect(stage.pose_of('door')).toEqual(AWAY)
    expect(stage.pose_of('book')).toEqual(HOME)
    expect(stage.order.flatMap((name) => stage.moves_of(name))).toEqual([])
  })

  test('runs its drawn step once the screen is measured, and again only when reopened', async () => {
    const onDrawn = vi.fn()
    const table = sceneOf([], onDrawn)
    const scenes = {
      ...doorsBetween([], []),
      table: (goTo) => {
        table.arrangement.value = [doorTo(BOX, goTo)]
        return table
      }
    }
    openGame(TABLE, scenes)
    await nextTick()
    expect(stage.exists).toBe(false)
    expect(onDrawn).not.toHaveBeenCalled()

    measureScreen()
    await nextTick()
    expect(stage.order).toEqual(['door'])
    expect(onDrawn).toHaveBeenCalledTimes(1)

    table.arrangement.value = [...table.arrangement.value, objectAt('pouch', HOME)]
    await nextTick()
    expect(stage.order).toContain('pouch')
    expect(onDrawn).toHaveBeenCalledTimes(1)

    await tap('door')
    expect(onDrawn).toHaveBeenCalledTimes(1)

    await tap('door')
    expect(onDrawn).toHaveBeenCalledTimes(2)
  })

  test('skips the drawn step of one left before it was drawn', async () => {
    const skipped = vi.fn()
    const drawn = vi.fn()
    let leave
    openGame(TABLE, {
      table: (goTo) => {
        leave = goTo
        return sceneOf([], skipped)
      },
      box: () => sceneOf([], drawn)
    })

    leave(BOX)
    measureScreen()
    await nextTick()

    expect(drawn).toHaveBeenCalledTimes(1)
    expect(skipped).not.toHaveBeenCalled()
  })
})

describe('the sample session', () => {
  test('brings its first card down from above to the centre, over the slotted cards', async () => {
    await startSampleRound()
    const above = stage.pose_of(FIRST_CARD)

    const [move] = stage.moves_of(FIRST_CARD)
    move.progress(1)

    expect(above.y).toBeLessThan(0)
    expect(stage.pose_of(FIRST_CARD)).toEqual({ x: 200, y: 369.7, tilt: 0, scale: 1 })
    expect(stage.order).toEqual(expect.arrayContaining(['The Fool', 'Old Willow', 'Lotus']))
  })

  test.each([
    ['Collect', 'all right', 80],
    ['Leave', 'all wrong', -80]
  ])('ends on %s when the answers are %s, which empties the table', async (label, _, dx) => {
    await playSampleRound(dx)
    expect(game.controls.action.label.text()).toBe(label)
    expect(game.controls.pouch.exists).toBe(true)

    await game.controls.action.trigger('click')

    expect(stage.order).toEqual([])
    expect(game.controls.action.exists).toBe(false)
    expect(game.controls.pouch.exists).toBe(false)
  })

  test('has the dealer say what the missed round asked and what it got', async () => {
    const run = sampleRun()
    const { target } = dealFrom(run, { cards: SAMPLE_CARDS, now: new Date() })

    const name = await playSampleRound(-80)

    const said = game.controls.bubble.thoughts.map((thought) => thought.text())
    expect(said).toEqual([`${name} asked ${formatCount(target)}.`, 'It got 0.'])
    expect(game.controls.line_place.attributes('style')).toContain('166px')
  })

  test('has the dealer say nothing when the round is cleared', async () => {
    await playSampleRound(80)

    expect(game.controls.action.exists).toBe(true)
    expect(game.controls.bubble.exists).toBe(false)
  })
})
