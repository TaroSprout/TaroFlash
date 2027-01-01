import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { LID_RISE } from '@/game/components/box/size'
import { useTableScene } from '@/game/scenes/table/table-scene'
import { useGame } from '@/game/use-game'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { moves } from '@tests/helpers/unfinished-moves'
import { Box } from '@tests/support/game/components/box/box'
import { BoxesIcon } from '@tests/support/game/components/boxes-icon/boxes-icon'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['Chinese', 'Biology', 'Guitar']
const BOXES = NAMES.map((name) => ({
  id: name.toLowerCase(),
  name,
  wood: 'honey',
  groups: [{ name: 'Cells' }, { name: 'Plants' }],
  loose: name !== 'Guitar'
}))
const NEW_BOX = { ...BOXES[0], id: 'new', name: 'New' }
const SPACE = { width: 1440, height: 900, sidebar: 0, cutout: 0 }
const CENTRE = { x: 720, y: 450 }
const ICON = { x: 54, y: 42.6977, scale: 0.6977 }

let stage, game, boxes, openings

function objectOf(name) {
  return stage.holding(Box).find((object) => new Box(object).lid.name.text() === name)
}

function boxOf(name) {
  return new Box(objectOf(name))
}

function icon() {
  return stage.holding(BoxesIcon)[0]
}

function row() {
  return NAMES.map((name) => ({
    ...stage.pose_of(objectOf(name)),
    lid: boxOf(name).lid_rise,
    dividers: boxOf(name).dividers.length
  }))
}

async function tap(object) {
  vi.advanceTimersByTime(1)
  pointerDown(object.element).up()
  await nextTick()
}

async function drag(el, { dx = 0, dy = 0 }) {
  vi.advanceTimersByTime(1)
  const finger = pointerDown(el, CENTRE)
  finger.move({ x: CENTRE.x + dx, y: CENTRE.y + dy })
  await nextTick()

  return finger
}

async function swipe(el, by) {
  const finger = await drag(el, by)
  vi.advanceTimersByTime(200)
  finger.up()
}

async function openBiology() {
  await tap(objectOf('Biology'))
  await finishMoves()
  emitSfx.mockClear()
}

async function finishMoves() {
  while (moves().length > 0) {
    for (const move of moves()) move.progress(1)
    await nextTick()
  }
}

function springs() {
  return moves().filter(({ vars }) => 'step' in vars)
}

function openGame(opens_at) {
  const space = shallowRef(SPACE)

  function openScene(place, goTo) {
    openings.push(place)

    return place.at === 'session' ? null : useTableScene({ boxes, space, opens_at: place, goTo })
  }

  return useGame(opens_at, openScene)
}

function layGame(box_id = 'biology', at = 'table') {
  openings = []
  boxes = shallowRef(BOXES)

  const laid = GameStage.mount_scene(() => openGame({ at, box_id }))

  stage = laid.stage
  game = laid.scene
}

function relayGame(box_id, at) {
  stage.unmount()
  layGame(box_id, at)
}

function expectOnlyWayBack() {
  expect(stage.objects).toHaveLength(1)
  expect(icon()).toBeDefined()
  expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })
  expect(game.action.value).toBeNull()
}

function expectOpened(name) {
  expect(stage.pose_of(objectOf(name))).toMatchObject(CENTRE)
  expect(boxOf(name).lid_rise).toBe(LID_RISE.up)

  for (const other of NAMES.filter((each) => each !== name)) {
    expect(stage.pose_of(objectOf(other)).y).toBe(CENTRE.y - SPACE.height)
    expect(boxOf(other).lid_rise).toBe(LID_RISE.shut)
  }
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
  emitSfx.mockClear()
  layGame()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
  vi.useRealTimers()
})

describe('an opened box', () => {
  test('a tap on the settled box opens it in the centre as the others leave off the top', async () => {
    const before = row()

    await tap(objectOf('Biology'))

    const at_first = row()
    expect(at_first.map(({ x, y }) => [x, y])).toEqual(before.map(({ x, y }) => [x, y]))
    expect(before.map(({ dividers }) => dividers)).toEqual([3, 3, 2])
    expect(at_first.map(({ dividers }) => dividers)).toEqual([3, 3, 2])
    expect(boxOf('Biology').divider_names.map((name) => name.text())).toEqual(['Cells', 'Plants'])
    expect(stage.pose_of(icon())).toMatchObject(ICON)
    expect(stage.moves_of(icon())).toEqual([])

    await finishMoves()
    expectOpened('Biology')
    expect(firstArgs(emitSfx)).toEqual(['box.open'])
  })

  test('the ornament leads back to the row, settled on the same box, with its own sound', async () => {
    const before = row()
    await openBiology()

    await tap(icon())
    expect(icon()).toBeUndefined()
    expect(moves()).not.toHaveLength(0)

    await finishMoves()
    expect(row()).toEqual(before)
    expect(game.place.value).toEqual({ at: 'table', box_id: 'biology' })
    expect(firstArgs(emitSfx)).toEqual(['box.close'])
  })

  test.each([
    ['another box', () => objectOf('Guitar').element],
    ['the cloth', () => stage.root.element]
  ])('a short pull up from %s gives only a little, then drops back', async (_, start) => {
    const before = row()

    const finger = await drag(start(), { dy: -90 })
    await finishMoves()

    const [chinese, biology] = row()
    expect(biology.y).toBeLessThan(CENTRE.y)
    expect(biology.y).toBeGreaterThan(CENTRE.y - 80)
    expect(chinese.y).toBeGreaterThan(CENTRE.y - 81)
    expect(game.place.value.at).toBe('table')

    vi.advanceTimersByTime(200)
    finger.up()
    await finishMoves()
    expect(row()).toEqual(before)
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('pulled up far enough, opens the selected box with the finger still down', async () => {
    const finger = await drag(stage.root.element, { dy: -190 })
    expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })

    await finishMoves()
    vi.advanceTimersByTime(200)
    finger.up()
    await finishMoves()

    expectOpened('Biology')
    expect(firstArgs(emitSfx)).toEqual(['box.open'])
  })

  test.each([
    ['the opened box', () => objectOf('Biology').element],
    ['the ornament', () => icon().element],
    ['the cloth', () => stage.root.element]
  ])('a swipe down from %s goes back to the same box, with one sound', async (_, start) => {
    const before = row()
    await openBiology()

    await swipe(start(), { dy: 190 })
    expect(game.place.value).toEqual({ at: 'table', box_id: 'biology' })

    await finishMoves()
    expect(row()).toEqual(before)
    expect(firstArgs(emitSfx)).toEqual(['box.close'])
  })

  test('the boxes carry on from where they were let go, on the same move', async () => {
    await swipe(objectOf('Biology').element, { dy: -200 })
    const [settling] = springs()
    const let_go_at = row().map(({ y }) => y)
    await nextTick()

    const row_moves = moves().filter(({ vars }) => 'step' in vars || 'share' in vars)
    expect(game.place.value.at).toBe('box')
    expect(row_moves).toEqual([settling])
    expect(row().map(({ y }) => y)).toEqual(let_go_at)
  })

  test('a short drag up, or any drag past either end, returns', async () => {
    const before = row()
    await swipe(objectOf('Biology').element, { dy: -50 })
    await finishMoves()
    await swipe(objectOf('Biology').element, { dy: 300 })
    await finishMoves()
    expect(row()).toEqual(before)

    await openBiology()
    await swipe(objectOf('Biology').element, { dy: -300 })
    await finishMoves()
    expectOpened('Biology')
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('an opening box rises to the centre without dipping below it, and a closing one the other way round', async () => {
    async function heightsAfter(dy) {
      const finger = await drag(stage.root.element, { dy })
      const heights = []

      for (let step = 0; step <= 100; step++) {
        springs().forEach((spring) => spring.progress(step / 100))
        heights.push(stage.pose_of(objectOf('Biology')).y)
      }

      vi.advanceTimersByTime(200)
      finger.up()
      await finishMoves()

      return heights
    }

    const opening = await heightsAfter(-190)
    expect(Math.max(...opening)).toBeLessThanOrEqual(CENTRE.y + 1)
    expectOpened('Biology')

    const closing = await heightsAfter(190)
    expect(Math.min(...closing)).toBeGreaterThanOrEqual(CENTRE.y - 1)
    expect(game.place.value.at).toBe('table')
  })

  describe('scrolled by a trackpad or a wheel', () => {
    const RISING = [0.3, 0.7, 1, 1, 0.9]
    const MOMENTUM = Array.from({ length: 45 }, (_, event) => 0.85 * 0.92 ** event)
    const JITTER = [1, 0.9, 1.1, 1]

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    })

    function scrollBy(deltaX, deltaY) {
      const wheel = new WheelEvent('wheel', { deltaX, deltaY, bubbles: true, cancelable: true })
      stage.root.element.dispatchEvent(wheel)
    }

    async function turnWheel(by) {
      scrollBy(0, by)
      vi.advanceTimersByTime(600)
      await finishMoves()
    }

    async function swipeTrackpad({ x = 0, y = 0 }) {
      const shares = [...RISING, ...MOMENTUM]

      shares.forEach((share, event) => {
        const size = share * JITTER[event % JITTER.length]

        vi.advanceTimersByTime(16)
        scrollBy(Math.round(x * size), Math.round(y * size))
      })

      vi.advanceTimersByTime(600)
      await finishMoves()
    }

    test.each([
      ['tiny', 8],
      ['normal', 25]
    ])('one %s trackpad swipe moves one box, momentum and all', async (_, peak) => {
      stage.unmount()
      layGame('chinese')

      await swipeTrackpad({ x: peak })

      expect(stage.pose_of(objectOf('Biology')).x).toBe(CENTRE.x)
    })

    test('a hard trackpad swipe flings the row past a box', async () => {
      stage.unmount()
      layGame('chinese')

      await swipeTrackpad({ x: 130 })

      expect(stage.pose_of(objectOf('Guitar')).x).toBe(CENTRE.x)
    })

    test('the momentum of a swipe that moved a box is ignored, small reversals included', async () => {
      stage.unmount()
      layGame('chinese')

      for (const size of [10, 40, 60, 55, 45, 35, 25, -2, 15, 10, -1, 5]) {
        vi.advanceTimersByTime(16)
        scrollBy(size, 0)
      }
      vi.advanceTimersByTime(700)
      await finishMoves()

      expect(stage.pose_of(objectOf('Biology')).x).toBe(CENTRE.x)
    })

    test('a pull held still leans for a moment, carries on if pulled again, then goes back', async () => {
      const offCentre = () => CENTRE.x - stage.pose_of(objectOf('Biology')).x
      const pullGently = () => {
        for (let event = 0; event < 6; event++) {
          vi.advanceTimersByTime(16)
          scrollBy(5, 0)
        }
      }

      pullGently()
      vi.advanceTimersByTime(500)
      await finishMoves()
      const held = offCentre()
      expect(held).toBeGreaterThan(5)

      pullGently()
      expect(offCentre()).toBeGreaterThan(held)

      vi.advanceTimersByTime(600)
      await finishMoves()
      expect(offCentre()).toBe(0)
      expect(emitSfx).not.toHaveBeenCalled()
    })

    test('one trackpad swipe opens the box, and its momentum never leans on it', async () => {
      await swipeTrackpad({ y: 25 })
      expectOpened('Biology')

      await swipeTrackpad({ y: -25 })
      expect(game.place.value.at).toBe('table')
    })

    test('one notch of a mouse wheel opens the box', async () => {
      scrollBy(0, 100)
      await finishMoves()

      expectOpened('Biology')
    })

    test.each([
      ['one box along', 25, 'biology'],
      ['past a box', 130, 'guitar']
    ])(
      'a trackpad swipe %s names the box it lands on, still on the table',
      async (_, x, box_id) => {
        relayGame('chinese')

        await swipeTrackpad({ x })

        expect(game.place.value).toEqual({ at: 'table', box_id })
        expect(openings).toHaveLength(1)
      }
    )

    test.each([
      ['a trackpad', () => swipeTrackpad({ y: 25 }), () => swipeTrackpad({ y: -25 })],
      ['a wheel', () => turnWheel(100), () => turnWheel(-100)]
    ])(
      '%s opens the box and goes back in the same scene, one sound each',
      async (_, open, close) => {
        await open()
        expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })
        expect(firstArgs(emitSfx)).toEqual(['box.open'])

        await close()
        expect(game.place.value).toEqual({ at: 'table', box_id: 'biology' })
        expect(firstArgs(emitSfx)).toEqual(['box.open', 'box.close'])
        expect(openings).toHaveLength(1)
      }
    )

    test('a sideways scroll in an opened box moves nothing', async () => {
      await openBiology()

      scrollBy(60, 0)
      expect(moves()).toEqual([])

      await swipeTrackpad({ x: 130 })
      expectOpened('Biology')
      expect(emitSfx).not.toHaveBeenCalled()
    })

    test('a tapped box scrolled open and shut again on its way over stays shut', async () => {
      await tap(objectOf('Guitar'))

      scrollBy(0, 100)
      expect(game.place.value.at).toBe('box')
      vi.advanceTimersByTime(130)
      scrollBy(0, -100)
      expect(game.place.value).toEqual({ at: 'table', box_id: 'guitar' })
      await finishMoves()

      expect(game.place.value).toEqual({ at: 'table', box_id: 'guitar' })
    })
  })

  test('a sideways swipe in an opened box moves nothing', async () => {
    await openBiology()

    await swipe(objectOf('Biology').element, { dx: -300 })

    expect(moves()).toEqual([])
    expectOpened('Biology')
  })

  test('an opened box stands only its own dividers and offers Study; one that is gone, only the way back', async () => {
    game.goTo({ at: 'box', box_id: 'guitar' })
    await nextTick()
    expect(boxOf('Guitar').dividers).toHaveLength(2)
    expect(game.action.value).toMatchObject({ label: 'Study', spot: { x: 720, y: 839.5 } })

    game.action.value.onPress()
    expect(game.place.value).toEqual({ at: 'session', box_id: 'guitar' })

    game.goTo({ at: 'box', box_id: 'gone' })
    await nextTick()
    expect(game.action.value).toBeNull()
    expect(icon()).toBeDefined()
  })

  test('Study pressed while a tapped box slides over is not interrupted by its opening', async () => {
    await tap(objectOf('Guitar'))
    game.action.value.onPress()
    await finishMoves()

    expect(game.place.value).toEqual({ at: 'session', box_id: 'guitar' })
    expect(firstArgs(emitSfx)).not.toContain('box.open')
  })

  test('Study pressed with a finger still on the cloth leaves nothing moving, and never opens the box', async () => {
    await tap(objectOf('Guitar'))
    emitSfx.mockClear()
    const finger = await drag(stage.root.element, { dy: -90 })

    game.action.value.onPress()
    expect(moves()).toEqual([])
    await nextTick()
    finger.move({ x: CENTRE.x, y: CENTRE.y - 300 })
    finger.up()
    await nextTick()

    expect(moves()).toEqual([])
    expect(game.place.value.at).toBe('session')
    expect(firstArgs(emitSfx)).not.toContain('box.open')
  })

  test('opening and going back stay in the one scene', async () => {
    await tap(objectOf('Biology'))
    await finishMoves()
    expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })

    await tap(icon())
    await finishMoves()
    await swipe(objectOf('Biology').element, { dy: -190 })
    await finishMoves()

    expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })
    expect(openings).toEqual([{ at: 'table', box_id: 'biology' }])
  })

  test('one finger held down opens the box and shuts it again, one sound each', async () => {
    const before = row()
    const finger = await drag(stage.root.element, { dy: -190 })
    await finishMoves()
    expectOpened('Biology')
    expect(firstArgs(emitSfx)).toEqual(['box.open'])

    finger.move(CENTRE)
    await finishMoves()
    expect(game.place.value).toEqual({ at: 'table', box_id: 'biology' })
    expect(firstArgs(emitSfx)).toEqual(['box.open', 'box.close'])

    vi.advanceTimersByTime(200)
    finger.up()
    await finishMoves()
    expect(row()).toEqual(before)
    expect(emitSfx).toHaveBeenCalledTimes(2)
  })

  test('opens directly inside a box already settled there, in silence', () => {
    relayGame('guitar', 'box')

    expect(moves()).toEqual([])
    expectOpened('Guitar')
    expect(stage.pose_of(icon())).toMatchObject(ICON)
    expect(game.place.value).toEqual({ at: 'box', box_id: 'guitar' })
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('the ornament and the raised lid are only there while a box is open, and Study never moves', async () => {
    const { spot, label } = game.action.value
    expect(icon()).toBeUndefined()
    expect(row().map(({ lid }) => lid)).toEqual(NAMES.map(() => LID_RISE.shut))

    await openBiology()

    expect(icon()).toBeDefined()
    expect(game.action.value).toMatchObject({ spot, label })
  })

  test.each([
    ['one is added before it', [NEW_BOX, ...BOXES]],
    ['the first is removed', BOXES.slice(1)],
    ['the row is reversed', [...BOXES].reverse()]
  ])('stays open and centred, in silence, when %s', async (_, next) => {
    await openBiology()

    boxes.value = next
    await nextTick()

    expect(stage.pose_of(objectOf('Biology'))).toMatchObject(CENTRE)
    await finishMoves()
    expect(stage.pose_of(objectOf('Biology'))).toMatchObject(CENTRE)
    expect(boxOf('Biology').lid_rise).toBe(LID_RISE.up)
    expect(game.place.value).toEqual({ at: 'box', box_id: 'biology' })
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test.each([
    ['with nothing touching it', () => null],
    ['with a finger on it', () => drag(objectOf('Biology').element, { dy: 50 })],
    ['with a finger on the cloth', () => drag(stage.root.element, { dy: 50 })]
  ])('deleted %s, leaves only the way back, which selects the first box', async (_, touch) => {
    await openBiology()
    const finger = await touch()

    boxes.value = BOXES.filter(({ id }) => id !== 'biology')
    await nextTick()
    await finishMoves()
    expectOnlyWayBack()

    vi.advanceTimersByTime(200)
    finger?.up()
    await finishMoves()
    expectOnlyWayBack()
    expect(emitSfx).not.toHaveBeenCalled()

    await tap(icon())
    await finishMoves()
    expect(game.place.value).toEqual({ at: 'table', box_id: 'chinese' })
    expect(stage.pose_of(objectOf('Chinese'))).toMatchObject(CENTRE)
    expect(firstArgs(emitSfx)).toEqual(['box.close'])
  })

  test('already gone when opened, still goes back to the first box on a swipe down', async () => {
    relayGame('gone', 'box')
    expect(stage.objects).toHaveLength(1)
    expect(game.place.value).toEqual({ at: 'box', box_id: 'gone' })

    await swipe(stage.root.element, { dy: 190 })
    await finishMoves()

    expect(game.place.value).toEqual({ at: 'table', box_id: 'chinese' })
    expect(firstArgs(emitSfx)).toEqual(['box.close'])
  })

  test('with reduced motion, opens and goes back at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    layGame()
    const before = row()

    await tap(objectOf('Biology'))
    expect(moves()).toHaveLength(0)
    expectOpened('Biology')

    await tap(icon())
    expect(moves()).toHaveLength(0)
    expect(row()).toEqual(before)
  })
})
