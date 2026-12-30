import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { formatCount } from '@/utils/number'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const CARDS = [{ id: 'a', front_text: 'a front', back_text: 'a back', cover: 'teal' }]
const PHONE = { width: 400, height: 800, sidebar: 0 }
const ROTATED = { width: 800, height: 400, sidebar: 0 }
const RESTING = { x: 200, y: 400, tilt: 2.5, scale: 1 }
const RAISED = { ...RESTING, y: 376, tilt: 0 }
const PLAYED = { x: 84, y: -10, tilt: 0.8, scale: expect.closeTo(134 / 314) }
const PIKE = 'The Pike'

let stage, scene, space, live

async function deal() {
  const run = { ...openRun(), dealt: [{ kind: 'animal', animal: 'the_pike' }] }
  const opened = useRun(run, { cards: CARDS, now: new Date(2026, 0, 10) }, vi.fn())
  live = opened.live
  space = shallowRef(PHONE)
  scene = effectScope().run(() => useSessionScene({ ...opened, cards: CARDS, space }))
  const Table = () => h(GameStage.component, { arrangement: scene.arrangement.value })

  stage = GameStage.mount_within(Table, { attachTo: document.body })
  scene.onDrawn()
  await nextTick()
}

function finish(name) {
  for (const move of stage.moves_of(name)) move.progress(1)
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

describe('deal scene', () => {
  test('the animal comes down from above with its sound, tilted, offering nothing yet', () => {
    expect(stage.pose_of(PIKE)).toEqual({ ...RESTING, y: -359 })

    finish(PIKE)

    expect(stage.pose_of(PIKE)).toEqual(RESTING)
    expect(firstArgs(emitSfx)).toEqual(['nav.page-forward'])
    expect(offered()).toEqual([null, null])
  })

  test('a tap raises and straightens it, with its line and Play', async () => {
    finish(PIKE)
    emitSfx.mockClear()

    await tapPike()
    finish(PIKE)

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
    finish(PIKE)
    emitSfx.mockClear()

    await tapPike()

    expect(stage.pose_of(PIKE)).toEqual(RAISED)
    expect(stage.moves_of(PIKE)).toEqual([])
    expect(scene.action.value.label).toBe('Play')
    expect(firstArgs(emitSfx)).toEqual([])
  })

  test('Play sends it straight to the pile at medium size, then brings the first card down', async () => {
    await tapPike()
    finish(PIKE)

    await play()

    const [leaving] = stage.moves_of(PIKE)
    const [arriving] = stage.moves_of('a front')
    expect(offered()).toEqual([null, null])
    expect(arriving.delay()).toBe(leaving.duration())

    finish(PIKE)
    finish('a front')
    expect(stage.pose_of(PIKE)).toEqual(PLAYED)
    expect(stage.pose_of('a front')).toEqual({ ...RESTING, y: 423.2, tilt: 0 })
  })

  test('a resize puts it in its new place at once', async () => {
    await tapPike()
    finish(PIKE)

    space.value = ROTATED
    await nextTick()

    expect(stage.pose_of(PIKE)).toEqual({ ...RAISED, x: 400, y: 176 })
    expect(stage.moves_of(PIKE)).toEqual([])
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
    expect(stage.moves_of(PIKE)).toEqual([])
    expect(firstArgs(emitSfx)).toEqual(['nav.page-forward', 'ui.select', 'nav.page-forward'])
  })
})
