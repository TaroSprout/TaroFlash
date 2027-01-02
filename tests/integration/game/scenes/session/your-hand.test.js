import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { laySessionTable } from '@tests/helpers/session-table'
import { firstArgs } from '@tests/helpers/spies'
import { finishMoves as finishAll, moves } from '@tests/helpers/unfinished-moves'
import { HandDivider } from '@tests/support/game/components/hand-divider/hand-divider'
import { HandIcon } from '@tests/support/game/components/hand-icon/hand-icon'
import { MinorArcanaCard } from '@tests/support/game/components/minor-arcana-card/minor-arcana-card'
import { MoonCard } from '@tests/support/game/components/moon-card/moon-card'

const motion = motionStoreStub()

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion }))

const CARDS = [{ id: 'a', front_text: 'a front', back_text: 'a back', cover: 'teal' }]
const HEIGHT = 951
const DUO_PORTRAIT = { width: 669, height: HEIGHT, sidebar: 0 }
const LOTUS = { id: 1, key: 'lotus', level: 1 }
const FOOLS = [2, 3].map((id) => ({ id, key: 'the_fool', level: 1 }))
const STARTED = {
  dealt: [{ kind: 'animal', animal: 'the_pike' }],
  power_ups: [LOTUS, ...FOOLS],
  moons: ['crescent', 'crescent']
}
const PIKE = 'The Pike'
const RESTING = { x: 334.5, y: 422, tilt: 2.5, scale: 1 }
const OPEN = { ...RESTING, y: 151 }
const RAISED = { ...RESTING, y: 398, tilt: 0 }

let stage, scene, send, icon, divider, rested

async function tap(name) {
  vi.advanceTimersByTime(1)
  pointerDown(stage.object(name)).up()
  await nextTick()
}

async function tapAndFinish(name) {
  await tap(name)
  finishAll()
}

function handCards() {
  const cards = [...stage.holding(MinorArcanaCard), ...stage.holding(MoonCard)]

  return cards.filter((card) => card.text() !== 'Lotus')
}

function offered() {
  return [scene.action.value?.label, Boolean(scene.line.value)]
}

function heights() {
  return ['Lotus', PIKE, divider, ...handCards()].map((name) => stage.pose_of(name).y)
}

function sharedShift() {
  const shifts = heights().map((y, index) => Math.round(y - rested[index]))
  expect(shifts).toEqual(Array(7).fill(shifts[0]))

  return shifts[0]
}

function on(name) {
  return name === 'the cloth' ? stage.root.element : stage.object(name === 'icon' ? icon : name)
}

function pull(name, y, x = 0) {
  const target = on(name)
  vi.advanceTimersByTime(1)
  const finger = pointerDown(target)
  vi.advanceTimersByTime(200)
  finger.move({ x, y })

  return finger
}

function swipe(name, y, x) {
  pull(name, y, x).up()
  finishAll()

  return nextTick()
}

function wheel(name, deltaY) {
  on(name).dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true }))
}

function scroll(name, deltaY) {
  for (let event = 0; event < 3; event++) wheel(name, deltaY)
  rest()
}

function rest() {
  vi.advanceTimersByTime(200)
  finishAll()
}

function belowScreen(names) {
  return names.every((name) => stage.pose_of(name).y > HEIGHT)
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  motion.prefers_reduced_motion = false
  const space = shallowRef(DUO_PORTRAIT)
  ;({ stage, scene, send } = laySessionTable(STARTED, { cards: CARDS, space }))
  send({ type: 'slot', loadout: [LOTUS] })
  scene.onDrawn()
  await nextTick()
  finishAll()
  ;[icon] = stage.holding(HandIcon)
  ;[divider] = stage.holding(HandDivider)
  rested = heights()
  emitSfx.mockClear()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
  vi.useRealTimers()
})

describe('Your Hand', () => {
  test('a tap on the icon opens the hand with one sound, moving everything together', async () => {
    const { y: tucked } = stage.pose_of('Lotus')
    expect(belowScreen([divider, ...handCards()])).toBe(true)

    await tap(icon)

    expect(moves()).toHaveLength(1)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])

    finishAll()
    expect(stage.pose_of(PIKE)).toEqual(OPEN)
    expect(stage.order.indexOf(PIKE)).toBeGreaterThan(stage.order.indexOf('Lotus'))
    expect(stage.pose_of('Lotus').y).toBe(tucked - 271)
    expect(belowScreen([icon])).toBe(true)
  })

  test('the hand holds each unslotted copy, then each moon, all at medium size', async () => {
    await tapAndFinish(icon)

    const cards = handCards()
    const names = cards.map((card) => card.text())
    expect(names).toEqual(['The Fool', 'The Fool', 'Crescent', 'Crescent'])
    expect(cards.map((card) => stage.pose_of(card).x)).toEqual([186, 285, 384, 483])
    expect(stage.pose_of(cards[0]).scale).toBe(1)
    expect(stage.pose_of(cards[2]).scale).toBeCloseTo(134 / 314)
    expect(stage.order.filter((name) => name === 'Lotus')).toHaveLength(1)
  })

  test('a tap on the animal closes the hand in silence without selecting it, and the next selects it', async () => {
    await tapAndFinish(icon)
    emitSfx.mockClear()

    await tapAndFinish(PIKE)

    expect(stage.pose_of(PIKE)).toEqual(RESTING)
    expect(firstArgs(emitSfx)).toEqual([])
    expect(offered()).toEqual([undefined, false])
    expect(belowScreen([divider, ...handCards()])).toBe(true)
    expect(belowScreen([icon])).toBe(false)

    await tap(PIKE)
    expect(moves()[0].duration()).toBe(0.15)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('a selected animal comes back selected, with Play and its line hidden meanwhile', async () => {
    await tapAndFinish(PIKE)
    expect(offered()).toEqual(['Play', true])

    await tapAndFinish(icon)
    expect(stage.pose_of(PIKE)).toEqual(OPEN)
    expect(offered()).toEqual([undefined, false])

    await tapAndFinish(PIKE)
    expect(stage.pose_of(PIKE)).toEqual(RAISED)
    expect(offered()).toEqual(['Play', true])
  })

  test('the icon is below the screen while studying and once the round ends', async () => {
    for (const input of [{ type: 'start' }, { type: 'answer', card_id: 'a', passed: true }]) {
      send(input)
      await nextTick()
      finishAll()
      expect(belowScreen([icon, divider, ...handCards()])).toBe(true)
    }
  })
})

describe('swiping and scrolling Your Hand', () => {
  test.each(['the cloth', 'Lotus', PIKE, 'icon'])('a swipe on %s moves all', async (name) => {
    const finger = pull(name, -60)
    finishAll()
    expect(sharedShift()).toBe(-271)
    finger.up()
    finishAll()
    expect(sharedShift()).toBe(-271)

    await swipe(name, 60)
    expect(sharedShift()).toBe(0)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test.each([
    ['a slow pull under a fifth of the way goes back', { from: -50, to: -50 }, 0, []],
    ['a fast flick under 50px goes on', { from: -10, to: -45 }, -271, ['ui.select']],
    ['a flick back towards the start goes back', { from: -50, to: -10 }, 0, []]
  ])('%s', (_, { from, to }, shift, sounds) => {
    const finger = pull('the cloth', from)
    vi.advanceTimersByTime(20)
    finger.move({ x: 0, y: to })
    finger.up()
    finishAll()

    expect(sharedShift()).toBe(shift)
    expect(firstArgs(emitSfx)).toEqual(sounds)
  })

  test('a swipe on a hand card or the divider, or a sideways one, moves nothing', async () => {
    await swipe(PIKE, -150, 200)
    expect(sharedShift()).toBe(0)

    await tapAndFinish(icon)
    for (const name of [handCards()[0], divider]) await swipe(name, 200)
    expect(sharedShift()).toBe(-271)
  })

  test('a short pull leans everything a little', () => {
    pull('the cloth', -27)

    expect(sharedShift()).toBe(-18)
  })

  test('a pull back down catches it on its way open', async () => {
    await tap(icon)
    moves()[0].progress(0.2)
    expect(sharedShift()).toBeLessThan(-20)

    await swipe('the cloth', 60)

    expect(sharedShift()).toBe(0)
  })

  test('pulled past open it stretches together, then returns', async () => {
    await tapAndFinish(icon)
    const finger = pull('the cloth', -100)
    const stretched = sharedShift()
    expect(stretched).toBeLessThan(-281)
    expect(stretched).toBeGreaterThan(-371)

    finger.up()
    finishAll()
    expect(sharedShift()).toBe(-271)
  })

  test('Play and its line go once the hand leaves closed, and return when it is shut', async () => {
    await tapAndFinish(PIKE)

    const finger = pull('the cloth', -9)
    expect(offered()).toEqual(['Play', true])
    finger.move({ x: 0, y: -20 })
    expect(offered()).toEqual([undefined, false])

    finger.up()
    finishAll()
    expect(offered()).toEqual(['Play', true])
  })

  test('under reduced motion it is in place as soon as the pull gives way', () => {
    motion.prefers_reduced_motion = true

    pull('the cloth', -60)

    expect(sharedShift()).toBe(-271)
  })

  test('scrolling down opens it and up closes it, over the hand too', () => {
    scroll('the cloth', 60)
    expect(sharedShift()).toBe(-271)

    scroll(handCards()[0], -60)
    expect(sharedShift()).toBe(0)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('one notch of a mouse wheel opens it, and one back closes it', () => {
    wheel('the cloth', 100)
    rest()
    expect(sharedShift()).toBe(-271)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])

    wheel('the cloth', -100)
    rest()
    expect(sharedShift()).toBe(0)
  })

  test('nothing moves it while studying', async () => {
    send({ type: 'start' })
    await nextTick()
    finishAll()
    const studying = heights()

    for (const name of ['the cloth', 'Lotus', 'a front']) {
      await swipe(name, -200)
      scroll(name, 60)
      expect(heights()).toEqual(studying)
    }
  })
})
