import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { useHandTrack } from '@/game/scenes/session/hand-track'
import { useStudy } from '@/game/scenes/session/study'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { dragBy, pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { finishMoves } from '@tests/helpers/unfinished-moves'
import { Flashcard } from '@tests/support/game/components/flashcard/flashcard'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const CARDS = ['a', 'b', 'c'].map((id) => ({
  id,
  front_text: `${id} front`,
  back_text: `${id} back`
}))
const PHONE = { width: 400, height: 800, sidebar: 0 }
const ROTATED = { width: 800, height: 400, sidebar: 0 }
const MOBILE = { width: 390, height: 844, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }
const SLOTTED = ['The Fool', 'Old Willow', 'Lotus']
const LOADOUT = ['the_fool', 'old_willow', 'lotus'].map((key, id) => ({ id, key, level: 1 }))
const CENTRE = { x: 200, y: 423.2, tilt: 0, scale: 0.85 }
const ABOVE = { ...CENTRE, y: -359 }
const PASSED = { ...CENTRE, x: 914, tilt: 45 }
const FAILED = { ...CENTRE, x: -514, tilt: -45 }

let stage, study, space, send, runEffect

function layTable({ screen = PHONE, loadout } = {}) {
  const now = new Date(2026, 0, 10)
  runEffect = vi.fn()
  space = shallowRef(screen)
  const { live, session, send: sendInput } = useRun(openRun(), { cards: CARDS, now }, runEffect)
  send = sendInput
  if (loadout) send({ type: 'slot', loadout })
  const Table = {
    setup() {
      const hand = useHandTrack({ live })
      study = useStudy({ session, send, cards: CARDS, space, hand })

      return () => h(GameStage.component, { arrangement: study.arrangement.value })
    }
  }

  stage = GameStage.mount_within(Table, {
    attachTo: document.body,
    stubs: { transition: false }
  })
}

async function openTable(options) {
  layTable(options)
  send({ type: 'start' })
  await nextTick()
}

function spotsOf(names) {
  return names.map((name) => {
    const { x, y } = stage.pose_of(name)

    return [x, y]
  })
}

function drag(name, dx, dy = 0) {
  return dragBy(stage.object(name), { x: dx, y: dy })
}

function swipe(name, dx) {
  drag(name, dx).up()

  return nextTick()
}

function tap(name, next) {
  pointerDown(stage.object(name)).up()

  return turnedTo(next)
}

function act(action) {
  study.action_set.value.run[action]()

  return nextTick()
}

function turnedTo(next) {
  return vi.waitFor(() => {
    const [card] = Flashcard.every(stage.root).slice(-1)
    const face = card.prompt.exists() ? card.prompt : card.answer
    for (const turn of card.turns_of(face)) turn.progress(1)
    expect(stage.order).toContain(next)
  })
}

function answers() {
  return runEffect.mock.calls
    .filter(([{ kind }]) => kind === 'save-review')
    .map(([{ card_id, passed }]) => [card_id, passed])
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  motion.prefers_reduced_motion = false
  emitSfx.mockClear()
  await openTable()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('studying', () => {
  test('the first card comes down from above to the centre, once the animal has left', () => {
    const [move] = stage.moves_of('a front')
    expect(stage.pose_of('a front')).toEqual(ABOVE)
    expect(move.delay()).toBe(0.25)

    stage.finish('a front')

    expect(stage.pose_of('a front')).toEqual(CENTRE)
    expect(stage.pose_of('b front')).toEqual(ABOVE)
    expect(firstArgs(emitSfx)).toEqual(['nav.page-forward'])
  })

  test('a tap flips the card and another flips it back, each with its sound', async () => {
    stage.finish('a front')
    emitSfx.mockClear()

    await tap('a front', 'a back')
    await tap('a back', 'a front')

    expect(firstArgs(emitSfx)).toEqual(['card.flip-away', 'card.flip-back'])
    expect(answers()).toEqual([])
  })

  test('the flip action turns the card over and back like a tap, and answers nothing', async () => {
    stage.finish('a front')
    emitSfx.mockClear()

    await act('flip')
    await turnedTo('a back')
    await act('flip')
    await turnedTo('a front')

    expect(firstArgs(emitSfx)).toEqual(['card.flip-away', 'card.flip-back'])
    expect(answers()).toEqual([])
  })

  test.each([
    ['right', 80, true, PASSED, 'card.grade-good'],
    ['left', -80, false, FAILED, 'card.grade-again']
  ])('a swipe %s answers and sends the card off that side', async (_, dx, passed, spot, sound) => {
    stage.finish('a front')
    const card = stage.object('a front')
    emitSfx.mockClear()

    await swipe('a front', dx)

    expect(answers()).toEqual([['a', passed]])
    expect(firstArgs(emitSfx)).toEqual(['gesture.zone-cross', sound])
    expect(stage.moves_of('a front')[0].duration()).toBe(0.25)
    expect(stage.moves_of('b front')[0].delay()).toBe(0.25)

    stage.finish('a front')
    stage.finish('b front')
    expect(stage.object('a front')).toBe(card)
    expect(stage.pose_of('a front')).toEqual(spot)
    expect(stage.pose_of('b front')).toEqual(CENTRE)
    expect(firstArgs(emitSfx).at(-1)).toBe('nav.page-forward')
  })

  test.each([
    ['pass', true, PASSED, 'card.grade-good'],
    ['fail', false, FAILED, 'card.grade-again']
  ])('the %s action answers like its swipe', async (action, passed, spot, sound) => {
    stage.finish('a front')
    emitSfx.mockClear()

    await act(action)

    expect(answers()).toEqual([['a', passed]])
    expect(firstArgs(emitSfx)).toEqual([sound])
    stage.finish('a front')
    expect(stage.pose_of('a front')).toEqual(spot)
  })

  test('there are no actions before the round starts', async () => {
    stage.unmount()
    layTable()
    expect(study.action_set.value).toBeNull()

    send({ type: 'start' })
    await nextTick()

    expect(study.action_set.value.kind).toBe('studying')
  })

  test('there are no actions while the table has no space', () => {
    expect(study.action_set.value.kind).toBe('studying')

    space.value = null

    expect(study.action_set.value).toBeNull()
  })

  test('there are no actions after the last answer', async () => {
    await act('pass')
    await act('fail')
    expect(study.action_set.value.kind).toBe('studying')

    await act('pass')

    expect(study.action_set.value).toBeNull()
  })

  test('a flipped card can be answered, and leaves with its answer showing', async () => {
    stage.finish('a front')
    await tap('a front', 'a back')

    await swipe('a back', -80)

    expect(answers()).toEqual([['a', false]])
    expect(stage.order).toEqual(['c front', 'b front', 'a back'])
  })

  test.each([
    ['vertical', 0, 200, 'up'],
    ['short', 50, 0, 'up'],
    ['cancelled', 80, 0, 'cancel']
  ])('a %s drag answers nothing, and the card returns', (_, dx, dy, release) => {
    stage.finish('a front')

    drag('a front', dx, dy)[release]()
    stage.finish('a front')

    expect(answers()).toEqual([])
    expect(stage.pose_of('a front')).toEqual(CENTRE)
  })

  test('rapid answers count once each, and leave an empty table', async () => {
    await swipe('a front', 80)
    await swipe('a front', 80)
    await swipe('b front', -80)
    await swipe('c front', 80)
    CARDS.forEach(({ front_text }) => stage.finish(front_text))

    expect(answers()).toEqual([
      ['a', true],
      ['b', false],
      ['c', true]
    ])
    expect(runEffect.mock.lastCall[0].kind).toBe('record-round')
    expect(stage.pose_of('a front')).toEqual(PASSED)
    expect(stage.pose_of('b front')).toEqual(FAILED)
    expect(stage.pose_of('c front')).toEqual(PASSED)
  })

  test('a resize puts every card in its new place at once', async () => {
    stage.finish('a front')
    await swipe('a front', 80)
    emitSfx.mockClear()

    space.value = ROTATED
    await nextTick()

    expect(stage.pose_of('a front')).toEqual({ x: 1514, y: 200, tilt: 45, scale: 1 })
    expect(stage.pose_of('b front')).toEqual({ x: 400, y: 200, tilt: 0, scale: 1 })
    expect(stage.moves_of('b front')).toEqual([])
    expect(firstArgs(emitSfx)).toEqual([])
  })

  test('under reduced motion the next card is there at once, and still heard', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    await openTable()

    await swipe('a front', 80)

    expect(stage.pose_of('a front')).toEqual(PASSED)
    expect(stage.pose_of('b front')).toEqual(CENTRE)
    expect(firstArgs(emitSfx).slice(-2)).toEqual(['card.grade-good', 'nav.page-forward'])
  })
})

describe('studying with power-ups slotted', () => {
  const TUCKED = [
    [73, 816],
    [153, 814],
    [233, 816]
  ]

  beforeEach(() => {
    stage.unmount()
    layTable({ screen: MOBILE, loadout: LOADOUT })
  })

  async function start() {
    send({ type: 'start' })
    await nextTick()
  }

  test('they are on the table before the first card, and stay put while it comes down', async () => {
    expect(spotsOf(SLOTTED)).toEqual(TUCKED)

    await start()

    expect(spotsOf(SLOTTED)).toEqual(TUCKED)
    expect(SLOTTED.flatMap((name) => stage.moves_of(name))).toEqual([])
    expect(stage.order.slice(-4)).toEqual(['a front', ...SLOTTED])
  })

  test.each([
    ['below the middle on mobile', MOBILE, 195, 391.7, 0.85],
    ['clear of the target on a closed Duo', DUO_CLOSED, 191, 314.7, 0.85],
    ['in the middle on an open Duo', { width: 669, height: 951, sidebar: 0 }, 334.5, 422, 1],
    [
      'in the middle on a phone on its side',
      { width: 568, height: 320, sidebar: 0 },
      284,
      106.5,
      0.85
    ]
  ])('the studied card rests above them, %s', async (_, screen, x, y, scale) => {
    stage.unmount()
    await openTable({ screen, loadout: LOADOUT })
    stage.finish('a front')

    expect(stage.pose_of('a front')).toEqual({ x, y, tilt: 0, scale })
  })

  test('they leave below the screen without a sound once the last card is answered', async () => {
    await start()
    await swipe('a front', 80)
    await swipe('b front', 80)
    stage.finish('c front')
    expect(spotsOf(SLOTTED)).toEqual(TUCKED)

    await swipe('c front', 80)
    emitSfx.mockClear()
    SLOTTED.forEach((name) => stage.finish(name))

    expect(spotsOf(SLOTTED)).toEqual([
      [73, 997],
      [153, 997],
      [233, 997]
    ])
    expect(firstArgs(emitSfx)).toEqual([])
  })

  test('a resize moves them to their new places', async () => {
    await start()

    space.value = DUO_CLOSED
    await nextTick()
    finishMoves()

    expect(spotsOf(SLOTTED)).toEqual([
      [73, 650],
      [191, 648],
      [309, 650]
    ])
  })
})
