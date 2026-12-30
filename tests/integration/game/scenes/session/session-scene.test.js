import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { standingOf } from '@/game/session/round'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { AnimalCard } from '@tests/support/game/components/animal-card/animal-card'
import { FlashcardCover } from '@tests/support/game/components/flashcard-cover/flashcard-cover'
import { Tally } from '@tests/support/game/components/tally/tally'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const CARDS = ['a', 'b', 'c'].map((id) => ({ id, front_text: id, cover: 'teal' }))
const PHONE = shallowRef({ width: 400, height: 800, sidebar: 0 })
const TOP_OF_PILE = { x: 84, y: -10, tilt: 0.8, scale: 1 }
const SCORE = { x: 84, y: 98, tilt: 0, scale: 1 }

let stage, session, score, target, cover

async function openTable() {
  const run = { ...openRun(), moons: ['crescent'] }
  const opened = useRun(run, { cards: CARDS, now: new Date(2026, 0, 10) }, vi.fn())
  session = opened.session
  const scene = effectScope().run(() => useSessionScene({ ...opened, cards: CARDS, space: PHONE }))
  const Table = () => h(GameStage.component, { arrangement: scene.arrangement.value })

  stage = GameStage.mount_within(Table, { attachTo: document.body })
  ;[score, target] = stage.holding(Tally)
  ;[cover] = stage.holding(FlashcardCover)
  opened.send({ type: 'start' })
  await nextTick()
}

function finish(name) {
  for (const move of stage.moves_of(name)) move.progress(1)
}

async function swipe(name, dx) {
  const pointer = pointerDown(stage.object(name))
  pointer.move({ x: dx, y: 0 })
  pointer.up()
  await nextTick()
}

async function countTo(progress) {
  const counts = gsap.globalTimeline.getChildren().filter(({ vars }) => 'beat' in vars)
  for (const count of counts) count.progress(progress)
  await nextTick()

  return Number(score.text())
}

const total = () => Math.floor(standingOf(session.value.round).score)

beforeAll(registerMotionEases)

beforeEach(openTable)

afterEach(() => {
  motion.prefers_reduced_motion = false
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('session scene', () => {
  test.each([
    ['right', 80, 914],
    ['left', -80, -514]
  ])(
    'a card swiped %s leaves, its cover lands before the next card comes, and only a pass scores',
    async (_, dx, x) => {
      await swipe('a', dx)

      expect(stage.pose_of(cover)).toEqual({ ...TOP_OF_PILE, y: -153 })
      const [[landing], [leaving], [arriving]] = [cover, 'a', 'b'].map((name) =>
        stage.moves_of(name)
      )
      expect([landing.delay(), landing.duration()]).toEqual([0, leaving.duration()])
      expect(arriving.delay()).toBe(landing.duration())
      ;['a', cover].forEach(finish)

      expect(stage.pose_of('a').x).toBe(x)
      expect(stage.pose_of(cover)).toEqual(TOP_OF_PILE)
      expect((await countTo(1)) > 0).toBe(dx > 0)
    }
  )

  test('the score is 0 over the target before the first answer', () => {
    expect(stage.moves_of(score)[0].delay()).toBe(0.25)
    ;[score, target].forEach(finish)

    expect(stage.pose_of(score)).toEqual(SCORE)
    expect(stage.pose_of(target)).toEqual({ ...SCORE, y: 120 })
    expect(score.text()).toBe('0')
    expect(target.text()).toBe(`${session.value.round.target}`)
  })

  test.each([
    ['a fail', -80],
    ['a quick second pass', 80]
  ])('a pass counts up to the whole total, on through %s', async (_, dx) => {
    await swipe('a', 80)
    const midway = await countTo(0.5)
    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(total())

    await swipe('b', dx)
    expect(score.text()).toBe(`${midway}`)
    expect(await countTo(1)).toBe(total())
  })

  test('covers land on top of the animal until three of them bury it', async () => {
    const [animal] = stage.holding(AnimalCard)
    await swipe('a', 80)
    finish(animal)
    expect(stage.pose_of(animal)).toMatchObject({ x: 85.5, y: -8, tilt: expect.closeTo(-1.2) })

    await swipe('b', -80)
    finish(animal)
    expect(stage.pose_of(animal)).toMatchObject({ x: 87, y: -6, tilt: expect.closeTo(1.6) })

    await swipe('c', 80)
    expect(stage.holding(AnimalCard)).toEqual([])
  })

  test('the end of the round takes the score off the screen and leaves the pile', async () => {
    for (const { id } of CARDS) await swipe(id, 80)
    const pile = stage.holding(FlashcardCover)
    ;[score, target, ...pile].forEach(finish)

    expect([score, target].map((tally) => stage.pose_of(tally).y)).toEqual([-52, -30])
    expect(pile.map((held) => stage.pose_of(held).y).sort()).toEqual([-10, -6, -8])
  })

  test('under reduced motion everything, and the final number, is there at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    await openTable()

    await swipe('a', 80)

    expect(stage.pose_of(cover)).toEqual(TOP_OF_PILE)
    expect(stage.pose_of(score)).toEqual(SCORE)
    expect(score.text()).toBe(`${total()}`)
  })
})
