import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { standingOf } from '@/game/session/round'
import { registerMotionEases } from '@/utils/motion/eases'
import { dragBy } from '@tests/helpers/pointer'
import { laySessionTable } from '@tests/helpers/session-table'
import { AnimalCard } from '@tests/support/game/components/animal-card/animal-card'
import { FlashcardCover } from '@tests/support/game/components/flashcard-cover/flashcard-cover'
import { Tally } from '@tests/support/game/components/tally/tally'

const motion = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  const { motionStoreStub } = await import('@tests/fixtures/motion')

  return reactive(motionStoreStub())
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion }))

const CARDS = ['a', 'b', 'c'].map((id) => ({ id, front_text: id, cover: 'teal' }))
const PHONE = shallowRef({ width: 400, height: 800, sidebar: 0 })
const TOP_OF_PILE = { x: 84, y: -10, tilt: 0.8, scale: 1 }
const SCORE = { x: 84, y: 98, tilt: 0, scale: 1 }

let stage, scene, session, send, score, target, cover

function layTable() {
  ;({ stage, scene, session, send } = laySessionTable(
    { moons: ['crescent'] },
    { cards: CARDS, space: PHONE }
  ))
  ;[score, target] = stage.holding(Tally)
  ;[cover] = stage.holding(FlashcardCover)
}

async function openTable() {
  layTable()
  send({ type: 'start' })
  await nextTick()
}

async function swipe(name, dx) {
  dragBy(stage.object(name), { x: dx, y: 0 }).up()
  await nextTick()
}

function countsRunning() {
  return gsap.globalTimeline.getChildren().filter(({ vars }) => 'beat' in vars)
}

async function countTo(progress) {
  for (const count of countsRunning()) count.progress(progress)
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
      ;['a', cover].forEach((name) => stage.finish(name))

      expect(stage.pose_of('a').x).toBe(x)
      expect(stage.pose_of(cover)).toEqual(TOP_OF_PILE)
      expect((await countTo(1)) > 0).toBe(dx > 0)
    }
  )

  test('the score is 0 over the target before the first answer', () => {
    expect(stage.moves_of(score)[0].delay()).toBe(0.25)
    ;[score, target].forEach((name) => stage.finish(name))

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

  test('a pass through the actions counts up to the whole total', async () => {
    scene.action_set.value.run.pass()
    await nextTick()

    const midway = await countTo(0.5)
    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(total())
    expect(await countTo(1)).toBe(total())
  })

  test('the study actions are offered from the start until the last card is answered', async () => {
    stage.unmount()
    layTable()
    expect(scene.action_set.value).toBeNull()

    send({ type: 'start' })
    for (const { id } of CARDS) {
      await nextTick()
      expect(scene.action_set.value.kind).toBe('studying')
      await swipe(id, 80)
    }

    expect(scene.action_set.value).toBeNull()
  })

  test('turning reduced motion on mid-count shows the whole total at once, and for later passes', async () => {
    await swipe('a', 80)
    await countTo(0.5)

    motion.prefers_reduced_motion = true
    await nextTick()
    expect(score.text()).toBe(`${total()}`)

    await swipe('b', 80)
    expect(await countTo(0.8)).toBe(total())
  })

  test('leaving the table stops the count', async () => {
    await swipe('a', 80)
    expect(countsRunning()).toHaveLength(1)

    stage.unmount()

    expect(countsRunning()).toEqual([])
  })

  test('covers land on top of the animal until three of them bury it', async () => {
    const [animal] = stage.holding(AnimalCard)
    await swipe('a', 80)
    stage.finish(animal)
    expect(stage.pose_of(animal)).toMatchObject({ x: 85.5, y: -8, tilt: expect.closeTo(-1.2) })

    await swipe('b', -80)
    stage.finish(animal)
    expect(stage.pose_of(animal)).toMatchObject({ x: 87, y: -6, tilt: expect.closeTo(1.6) })

    await swipe('c', 80)
    expect(stage.holding(AnimalCard)).toEqual([])
  })

  test('the end of the round takes the score off the screen and leaves the pile', async () => {
    for (const { id } of CARDS) await swipe(id, 80)
    const pile = stage.holding(FlashcardCover)
    ;[score, target, ...pile].forEach((name) => stage.finish(name))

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
