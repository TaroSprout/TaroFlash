import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { formatCount } from '@/utils/number'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { laySessionTable } from '@tests/helpers/session-table'
import { firstArgs } from '@tests/helpers/spies'
import { finishMoves, moves } from '@tests/helpers/unfinished-moves'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const CARDS = [{ id: 'a', front_text: 'a front', back_text: 'a back', cover: 'teal' }]
const PHONE = { width: 400, height: 800, sidebar: 0 }
const ROTATED = { width: 800, height: 400, sidebar: 0 }
const RESTING = { x: 200, y: 400, tilt: 2.5, scale: 0.85 }
const RAISED = { ...RESTING, y: 376, tilt: 0 }
const PLAYED = { x: 84, y: -10, tilt: 0.8, scale: expect.closeTo(134 / 314) }
const PIKE = 'The Pike'

let stage, scene, space, live

async function deal() {
  const dealt = [{ kind: 'animal', animal: 'the_pike' }]
  space = shallowRef(PHONE)
  ;({ stage, scene, live } = laySessionTable({ dealt }, { cards: CARDS, space }))
  scene.onDrawn()
  await nextTick()
}

async function tapPike() {
  pointerDown(stage.object(PIKE)).up()
  await nextTick()
}

async function play() {
  scene.action.value.onPress()
  await nextTick()
}

function offered() {
  return [scene.action.value, scene.line.value]
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  motion.prefers_reduced_motion = false
  emitSfx.mockClear()
  await deal()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('the deal', () => {
  test('the animal comes down from above with its sound, tilted, offering nothing yet', () => {
    expect(stage.pose_of(PIKE)).toEqual({ ...RESTING, y: -359 })

    finishMoves()

    expect(stage.pose_of(PIKE)).toEqual(RESTING)
    expect(firstArgs(emitSfx)).toEqual(['nav.page-forward'])
    expect(offered()).toEqual([null, null])
    expect(scene.row.value.reachAt()).toEqual([])
  })

  test('a tap raises and straightens it, with its line and Play', async () => {
    finishMoves()
    emitSfx.mockClear()

    await tapPike()
    expect(moves().map((move) => move.duration())).toEqual([0.15])
    finishMoves()

    const target = formatCount(live.value.session.round.target)
    expect(stage.pose_of(PIKE)).toEqual(RAISED)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
    expect(scene.action.value).toMatchObject({ label: 'Play', spot: { x: 200, y: 640 } })
    expect(scene.line.value.over).toBe(200)
    expect(scene.line.value.thoughts.at(-1)).toEqual([
      { text: 'It takes ' },
      { text: target, tone: 'target' }
    ])
  })

  test('a second tap changes nothing, in silence', async () => {
    await tapPike()
    finishMoves()
    emitSfx.mockClear()

    await tapPike()

    expect(stage.pose_of(PIKE)).toEqual(RAISED)
    expect(moves()).toEqual([])
    expect(scene.action.value.label).toBe('Play')
    expect(firstArgs(emitSfx)).toEqual([])
  })

  test('Play sends it straight to the pile at medium size, then brings the first card down', async () => {
    await tapPike()
    finishMoves()

    await play()

    const [leaving] = stage.moves_of(PIKE)
    const [arriving] = stage.moves_of('a front')
    expect(offered()).toEqual([null, null])
    expect(arriving.delay()).toBe(leaving.duration())

    finishMoves()
    expect(stage.pose_of(PIKE)).toEqual(PLAYED)
    expect(stage.pose_of('a front')).toEqual({ ...RESTING, y: 423.2, tilt: 0 })
  })

  test('a resize glides it to its new place', async () => {
    await tapPike()
    finishMoves()

    space.value = ROTATED
    await nextTick()
    expect(stage.pose_of(PIKE)).toEqual(RAISED)
    finishMoves()

    expect(stage.pose_of(PIKE)).toEqual({ ...RAISED, x: 400, y: 176, scale: 1 })
    expect(scene.action.value.spot).toEqual({ x: 400, y: 336 })
  })

  test('under reduced motion it is in each place at once, and still heard', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    emitSfx.mockClear()

    await deal()
    expect(stage.pose_of(PIKE)).toEqual(RESTING)

    await tapPike()
    expect(stage.pose_of(PIKE)).toEqual(RAISED)

    await play()
    expect(stage.pose_of(PIKE)).toEqual(PLAYED)
    expect(moves()).toEqual([])
    expect(firstArgs(emitSfx)).toEqual(['nav.page-forward', 'ui.select', 'nav.page-forward'])
  })
})
