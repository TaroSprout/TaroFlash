import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { BODY } from '@/game/components/box/size'
import { SAMPLE_CARDS } from '@/game/dev/sample-cards'
import SampleRound from '@/game/dev/sample-round.vue'
import { sampleRun } from '@/game/dev/sample-run'
import GameComponent from '@/game/game.vue'
import { dealFrom, openRun } from '@/game/session/run'
import { t } from '@/i18n'
import { createLayoutContext } from '@/layout-context'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { nextFrame } from '@/utils/next-frame'
import { formatCount } from '@/utils/number'
import { pressKey } from '@tests/helpers/keyboard'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { dragBy, pointerDown } from '@tests/helpers/pointer'
import { firstArgs, spies } from '@tests/helpers/spies'
import { moves } from '@tests/helpers/unfinished-moves'
import { Box } from '@tests/support/game/components/box/box'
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
const SECOND_CARD = 'Largest planet'
const MOONS = ['New Moon', 'Full Moon', 'Eclipse']
const DUO_CLOSED = [466, { right: 84 }, 678]
const DUO_PORTRAIT = [669, {}, 951]
const STUDY_KEYS = [' ', 'ArrowRight', 'ArrowLeft']

let game, stage, measureScreen, reportCameraArea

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

function counting(counts, objects = []) {
  return { ...sceneOf(objects), counts }
}

function shownCounts() {
  return game.fixtures.counts.map((count) => count.text())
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

async function press(key) {
  const event = pressKey(key)
  await nextTick()

  return event
}

async function expectKeysIgnored() {
  const order = stage.order
  emitSfx.mockClear()

  for (const key of STUDY_KEYS) {
    const event = await press(key)
    expect(event.defaultPrevented).toBe(false)
  }

  expect(stage.order).toEqual(order)
  expect(emitSfx).not.toHaveBeenCalled()
}

function answerSounds() {
  return firstArgs(emitSfx).filter((sound) => sound.startsWith('card.grade'))
}

function headingOf(name) {
  stage.finish(name)

  return stage.pose_of(name)
}

async function openSampleRound() {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const [{ animal }] = openRun().dealt
  const name = t(`animal-card.${animal}.name`)
  mountStage(SampleRound)
  measureScreen()
  await nextTick()

  return name
}

async function startSampleRound() {
  const name = await openSampleRound()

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

async function resizeTo(screen) {
  measureScreen(...screen)
  await nextFrame()
  await nextTick()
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
    start: (report, on_chip) => {
      reportCameraArea = on_chip
      measureScreen = (width = 400, insets = {}, viewport_height = 800) =>
        report(measurementOf(width, insets, { viewport_height }))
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

  test('have the pouch and counts inside the stage, and the line and action in front of it', () => {
    const extras = {
      line: shallowRef(lineOf('It got 120.')),
      action: shallowRef(actionOf('Leave'))
    }
    const counts = shallowRef({ beads: 1, fortune: 2 })
    openMeasured(SESSION, { session: () => ({ ...counting(counts), ...extras }) })
    const { fixtures, controls } = game
    const behind_dim = Array.from(stage.between.element.children)
    const in_front = Array.from(controls.root.element.children)

    expect(shownCounts()).toEqual(['1', '2'])
    expect(fixtures.pouch.exists).toBe(true)
    expect(behind_dim).toEqual([fixtures.root.element, stage.dim.element])
    expect(in_front).toEqual([controls.line_place.element, controls.action_place.element])
  })

  test('keep the same cloth in another place', async () => {
    openMeasured(TABLE, doorsBetween([], []))
    const cloth = game.cloth.root.element

    await tap('door')

    expect(game.cloth.root.element).toBe(cloth)
  })

  test('show the pouch everywhere but the start', async () => {
    openMeasured(START, {
      start: (goTo) => sceneOf([doorTo(TABLE, goTo)]),
      table: (goTo) => sceneOf([doorTo(SESSION, goTo)]),
      session: (goTo) => sceneOf([doorTo(START, goTo)])
    })
    expect(game.fixtures.pouch.exists).toBe(false)

    await tap('door')
    expect(game.fixtures.pouch.exists).toBe(true)

    await tap('door')
    expect(game.fixtures.pouch.exists).toBe(true)

    await tap('door')
    expect(game.fixtures.pouch.exists).toBe(false)
  })

  test('show only cloth when the app opens with nothing made yet', () => {
    const warn = vi.spyOn(console, 'warn')
    openMeasured(START, {})

    expect(game.cloth.exists).toBe(true)
    expect(stage.order).toEqual([])
    expect(game.fixtures.pouch.exists).toBe(false)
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

describe('the counts a place offers', () => {
  test('are on screen for as long as the place offers them, and follow them', async () => {
    const counts = shallowRef(null)
    openMeasured(TABLE, { table: () => counting(counts) })
    expect(stage.exists).toBe(true)
    expect(shownCounts()).toEqual([])

    counts.value = { beads: 1234, fortune: 12 }
    await nextTick()
    expect(shownCounts()).toEqual(['1,234', '12'])

    counts.value = { beads: 1234, fortune: 15 }
    await nextTick()
    expect(shownCounts()).toEqual(['1,234', '15'])

    counts.value = null
    await nextTick()
    expect(shownCounts()).toEqual([])
  })

  test('go with the place, even if the place left behind offers them again', async () => {
    const counts = shallowRef({ beads: 1234, fortune: 12 })
    openMeasured(TABLE, { table: (goTo) => counting(counts, [doorTo(BOX, goTo)]) })
    expect(shownCounts()).toEqual(['1,234', '12'])

    await tap('door')
    expect(stage.exists).toBe(true)
    expect(shownCounts()).toEqual([])

    counts.value = { beads: 1300, fortune: 15 }
    await nextTick()
    expect(shownCounts()).toEqual([])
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

describe('the sample table', () => {
  test('lays out the four boxes, and Study leads to the sample session', async () => {
    mountStage(() => h(SampleRound, { opens_at: TABLE }))
    measureScreen()
    await nextTick()
    const boxes = stage.holding(Box).map((object) => new Box(object))
    expect(boxes.map(({ lid }) => lid.name.text())).toEqual([
      'Chinese',
      'Biology',
      'Guitar',
      'History'
    ])
    expect(game.controls.action.label.text()).toBe('Study')

    await game.controls.action.trigger('click')

    expect(stage.order).toContain('The Fool')
    expect(shownCounts()).toEqual(['1,234', formatCount(sampleRun().fortune)])
  })

  test.each([
    ['the bare cloth moves the row', 600, -1],
    ['the pouch leaves it alone', 100, 0]
  ])('a drag from %s', async (_, y, moved) => {
    mountStage(() => h(SampleRound, { opens_at: TABLE }))
    measureScreen()
    await nextTick()
    const [chinese] = stage.holding(Box)
    const before = stage.pose_of(chinese).x
    vi.advanceTimersByTime(1)

    const finger = pointerDown(stage.root.element, { x: 380, y })
    finger.move({ x: 320, y })

    const travelled = stage.pose_of(chinese).x - before
    expect(Math.sign(Math.round(travelled))).toBe(moved)
  })

  test.each([
    ['the bare cloth moves the row', 600, true],
    ['the pouch leaves it alone', 100, false]
  ])('a scroll over %s', async (_, clientY, moves_row) => {
    mountStage(() => h(SampleRound, { opens_at: TABLE }))
    measureScreen()
    await nextTick()
    const [chinese] = stage.holding(Box)
    const before = stage.pose_of(chinese).x
    const spot = { clientX: 380, clientY, bubbles: true, cancelable: true }
    const wheel = new WheelEvent('wheel', { deltaX: 60, ...spot })

    stage.root.element.dispatchEvent(wheel)

    expect(wheel.defaultPrevented).toBe(moves_row)
    expect(stage.pose_of(chinese).x < before).toBe(moves_row)
  })
})

describe('the camera area growing on the closed Duo', () => {
  const ABOVE_SLID_POUCH_END = 300

  async function openTable() {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(BODY.width)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(BODY.height)
    mountStage(() => h(SampleRound, { opens_at: TABLE }))
    measureScreen(...DUO_CLOSED)
    await nextTick()
  }

  async function resizeCameraArea(height) {
    reportCameraArea({ x: 390, y: 0, width: 68, height }, 0.35)
    await nextTick()
  }

  async function growCameraArea() {
    await resizeCameraArea(176)
    for (const move of moves()) move.progress(1)
  }

  function scrollAt(clientY) {
    const spot = { clientX: 440, clientY, bubbles: true, cancelable: true }
    const wheel = new WheelEvent('wheel', { deltaX: 60, ...spot })
    stage.root.element.dispatchEvent(wheel)

    return wheel.defaultPrevented
  }

  function places() {
    return stage.holding(Box).map((object) => stage.pose_of(object))
  }

  test('moves the boxes beside the selected one down clear of the pouch, at the same size', async () => {
    await openTable()
    const before = places()

    await growCameraArea()

    const drops = places().map(({ y }, index) => Math.round(y - before[index].y))
    expect(drops).toEqual([0, 71, 71, 71])
    expect(places().map(({ scale }) => scale)).toEqual(before.map(({ scale }) => scale))
  })

  test('leaves an opened box where it is', async () => {
    await openTable()
    const [first] = stage.holding(Box)
    const on_table = stage.pose_of(first).scale
    vi.advanceTimersByTime(1)
    pointerDown(first.element).up()
    await nextTick()
    for (const move of moves()) move.progress(1)
    const opened = stage.pose_of(first)
    expect(opened.scale).toBeGreaterThan(on_table)

    await growCameraArea()

    expect(stage.pose_of(first)).toEqual(opened)
  })

  test('has the pouch leave a scroll alone where it has slid to', async () => {
    await openTable()
    expect(scrollAt(ABOVE_SLID_POUCH_END)).toBe(true)

    await growCameraArea()

    expect(scrollAt(ABOVE_SLID_POUCH_END)).toBe(false)
  })

  test('has the pouch leave a scroll alone until it has slid back up past it', async () => {
    await openTable()
    await growCameraArea()

    await resizeCameraArea(84)
    expect(scrollAt(ABOVE_SLID_POUCH_END)).toBe(false)

    for (const move of moves()) move.progress(1)
    expect(scrollAt(ABOVE_SLID_POUCH_END)).toBe(true)
  })

  test('keeps a held box held', async () => {
    await openTable()
    const [first] = stage.holding(Box)
    vi.advanceTimersByTime(1)
    const finger = pointerDown(first.element, { x: 233, y: 400 })
    finger.move({ x: 213, y: 400 })

    await growCameraArea()
    const held = stage.pose_of(first).x
    finger.move({ x: 200, y: 400 })

    expect(stage.pose_of(first).x).toBeLessThan(held)
  })
})

describe('the sample session', () => {
  test('brings its first card down from above to the centre, over the slotted cards', async () => {
    await startSampleRound()
    const above = stage.pose_of(FIRST_CARD)

    const [move] = stage.moves_of(FIRST_CARD)
    move.progress(1)

    expect(above.y).toBeLessThan(0)
    expect(stage.pose_of(FIRST_CARD)).toEqual({ x: 200, y: 369.7, tilt: 0, scale: 0.85 })
    expect(stage.order).toEqual(expect.arrayContaining(['The Fool', 'Old Willow', 'Lotus']))
  })

  test.each([
    ['Collect', 'all right', 80],
    ['Leave', 'all wrong', -80]
  ])('ends on %s when the answers are %s, which leads to the moons', async (label, _, dx) => {
    await playSampleRound(dx)
    expect(game.controls.action.label.text()).toBe(label)

    await game.controls.action.trigger('click')

    expect(stage.order).toEqual(MOONS)
    expect(game.controls.action.exists).toBe(false)
    expect(game.fixtures.pouch.exists).toBe(true)
    expect(shownCounts()).toEqual(['1,234', formatCount(sampleRun().fortune)])
  })

  test('has the dealer say what the missed round asked and what it got', async () => {
    const run = sampleRun()
    const { target } = dealFrom(run, { cards: SAMPLE_CARDS, now: new Date() })

    const name = await playSampleRound(-80)

    const said = game.controls.bubble.thoughts.map((thought) => thought.text())
    expect(said).toEqual([`${name} asked ${formatCount(target)}.`, 'It got 0.'])
    expect(game.controls.line_place.attributes('style')).toContain('166px')
  })

  test('has no row, so a cloth drag and a sideways scroll move nothing', async () => {
    mountStage(() => h(SampleRound, { opens_at: TABLE }))
    measureScreen()
    await nextTick()
    await game.controls.action.trigger('click')
    expect(stage.order).toContain('The Fool')
    const posesNow = () => stage.order.map((name) => stage.pose_of(name))
    const before = posesNow()
    emitSfx.mockClear()

    vi.advanceTimersByTime(1)
    const finger = pointerDown(stage.root.element, { x: 380, y: 600 })
    finger.move({ x: 280, y: 600 })
    expect(posesNow()).toEqual(before)
    finger.up()
    const wheel = new WheelEvent('wheel', { deltaX: 60, bubbles: true, cancelable: true })
    stage.root.element.dispatchEvent(wheel)

    expect(wheel.defaultPrevented).toBe(false)
    expect(posesNow()).toEqual(before)
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('has the dealer say nothing when the round is cleared', async () => {
    await playSampleRound(80)

    expect(game.controls.action.exists).toBe(true)
    expect(game.controls.bubble.exists).toBe(false)
  })
})

describe('the counts in the sample session', () => {
  test('show the beads and the run’s Fortune on the deal and while studying', async () => {
    const expected = ['1,234', formatCount(sampleRun().fortune)]
    const name = await openSampleRound()
    expect(shownCounts()).toEqual(expected)

    await tap(name)
    await game.controls.action.trigger('click')

    expect(stage.order).toContain(FIRST_CARD)
    expect(shownCounts()).toEqual(expected)
  })

  test.each([
    ['cleared', 80, 'Collect'],
    ['missed', -80, 'Leave']
  ])('are gone once the round is %s', async (_, dx, label) => {
    await playSampleRound(dx)

    expect(game.controls.action.label.text()).toBe(label)
    expect(shownCounts()).toEqual([])
  })
})

describe('a spread row', () => {
  const spread_card = { width: 60, height: 60 }

  test('floats over the pouch in a session, and rests on the start page', async () => {
    const card = objectAt('card', { ...HOME, x: 360, y: 60 }, { spread_card })
    const start = (goTo) => sceneOf([doorTo(SESSION, goTo), card])
    const session = (goTo) => sceneOf([doorTo(START, goTo), card])
    openMeasured(START, { start, session })
    await nextTick()
    expect(stage.layers).toEqual(['door', 'card', 'between'])

    await tap('door')
    expect(stage.layers).toEqual(['door', 'between', 'card'])

    await tap('door')
    expect(stage.layers).toEqual(['door', 'card', 'between'])
  })

  test('floats once a count grows to reach it, and settles when the counts go', async () => {
    const card = objectAt('card', { ...HOME, x: 280, y: 142 }, { spread_card })
    const counts = shallowRef({ beads: 1, fortune: 1 })
    openMeasured(SESSION, { session: () => counting(counts, [card]) })
    await nextTick()
    expect(stage.layers).toEqual(['card', 'between'])

    counts.value = { beads: 1234567, fortune: 1 }
    await nextTick()
    expect(stage.layers).toEqual(['between', 'card'])

    counts.value = null
    await nextTick()
    expect(stage.layers).toEqual(['card', 'between'])
  })
})

describe('the sample moons', () => {
  const floating = ['between', ...MOONS]
  const resting = [...MOONS, 'between']

  beforeEach(async () => {
    await playSampleRound(80)
    await game.controls.action.trigger('click')
    await resizeTo(DUO_CLOSED)
  })

  test('float while one is selected, settle on a second tap, and stay put', async () => {
    MOONS.forEach((name) => stage.finish(name))
    const poses = MOONS.map((name) => stage.pose_of(name))

    for (const layers of [floating, resting]) {
      await tap('Eclipse')
      expect(stage.layers).toEqual(layers)
      expect(MOONS.map((moon) => stage.pose_of(moon))).toEqual(poses)
    }
  })

  test.each([
    ['smaller and closer together on a closed Duo', DUO_CLOSED, 0.85, 287],
    ['full size and further apart on an open Duo', DUO_PORTRAIT, 1, 334]
  ])('are %s', async (_, screen, scale, spacing) => {
    await resizeTo(screen)
    MOONS.forEach((name) => stage.finish(name))

    const [left, middle, right] = MOONS.map((name) => stage.pose_of(name))
    expect([left.scale, middle.scale, right.scale]).toEqual([scale, scale, scale])
    expect(middle.x - left.x).toBeCloseTo(spacing)
    expect(right.x - middle.x).toBeCloseTo(spacing)
  })

  test('float or settle with the screen while one is selected', async () => {
    await tap('Full Moon')
    expect(stage.layers).toEqual(floating)

    await resizeTo(DUO_PORTRAIT)
    expect(stage.layers).toEqual(resting)

    await resizeTo(DUO_CLOSED)
    expect(stage.layers).toEqual(floating)
  })
})

describe('studying by keyboard', () => {
  test('stops with the place, before the next one is even drawn', () => {
    const run = spies('flip', 'pass', 'fail')
    let leave
    const table = (goTo) => {
      leave = goTo
      return { ...sceneOf([]), action_set: shallowRef({ kind: 'studying', run }) }
    }
    openMeasured(TABLE, { table })
    pressKey(' ')
    expect(run.flip).toHaveBeenCalledTimes(1)

    leave(BOX)
    for (const key of STUDY_KEYS) pressKey(key)

    expect(run.flip).toHaveBeenCalledTimes(1)
    expect(run.pass).not.toHaveBeenCalled()
    expect(run.fail).not.toHaveBeenCalled()
  })

  test('flips the card with Space, and flips it back', async () => {
    const [{ back_text }] = SAMPLE_CARDS
    await startSampleRound()

    await press(' ')
    expect(stage.order).toContain(back_text)
    expect(stage.order).not.toContain(FIRST_CARD)

    await press(' ')
    expect(stage.order).toContain(FIRST_CARD)
    expect(stage.order).not.toContain(back_text)
  })

  test.each([
    ['ArrowRight', 'Collect'],
    ['ArrowLeft', 'Leave']
  ])('answers every card with %s, unflipped, and ends on %s', async (key, label) => {
    await startSampleRound()
    emitSfx.mockClear()

    for (const { front_text } of SAMPLE_CARDS) {
      expect(game.controls.action.exists).toBe(false)
      expect(stage.order).toContain(front_text)
      await press(key)
    }

    expect(game.controls.action.label.text()).toBe(label)
    expect(answerSounds()).toHaveLength(SAMPLE_CARDS.length)
    expect(firstArgs(emitSfx)).not.toContain('card.flip-away')
  })

  test.each([
    ['ArrowRight', 'right', 80, 'card.grade-good'],
    ['ArrowLeft', 'left', -80, 'card.grade-again']
  ])('sends a card off with %s just as a swipe %s does', async (key, _, dx, sound) => {
    await startSampleRound()
    emitSfx.mockClear()

    await press(key)
    const pressed = headingOf(FIRST_CARD)
    await swipe(SECOND_CARD, dx)
    const swiped = headingOf(SECOND_CARD)

    expect(pressed).toEqual(swiped)
    expect(Math.sign(pressed.tilt)).toBe(Math.sign(dx))
    expect(answerSounds()).toEqual([sound, sound])
  })

  test('sends a held card off at once, and the pointer has no more hold on it', async () => {
    await startSampleRound()
    stage.finish(FIRST_CARD)
    const pointer = dragBy(stage.object(FIRST_CARD), { x: -30, y: 0 })
    emitSfx.mockClear()

    await press('ArrowRight')
    const answered = headingOf(FIRST_CARD)
    pointer.move({ x: -80, y: 0 })
    pointer.up()
    await nextTick()

    expect(Math.sign(answered.tilt)).toBe(1)
    expect(stage.pose_of(FIRST_CARD)).toEqual(answered)
    expect(answerSounds()).toEqual(['card.grade-good'])
    expect(stage.order).toContain(SECOND_CARD)
  })

  test('does nothing before Play, or once the round is over', async () => {
    const name = await openSampleRound()
    await expectKeysIgnored()

    await tap(name)
    await expectKeysIgnored()

    await game.controls.action.trigger('click')
    for (const _ of SAMPLE_CARDS) await press('ArrowRight')
    expect(game.controls.action.label.text()).toBe('Collect')
    await expectKeysIgnored()
  })
})
