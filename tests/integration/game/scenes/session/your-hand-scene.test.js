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
import { HandDivider } from '@tests/support/game/components/hand-divider/hand-divider'
import { HandIcon } from '@tests/support/game/components/hand-icon/hand-icon'
import { MinorArcanaCard } from '@tests/support/game/components/minor-arcana-card/minor-arcana-card'
import { MoonCard } from '@tests/support/game/components/moon-card/moon-card'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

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

let stage, scene, send, icon, divider

async function tap(name) {
  pointerDown(stage.object(name)).up()
  await nextTick()
}

function finishAll() {
  stage.objects.forEach((object) => stage.finish(object))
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

function belowScreen(names) {
  return names.every((name) => stage.pose_of(name).y > HEIGHT)
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  const space = shallowRef(DUO_PORTRAIT)
  ;({ stage, scene, send } = laySessionTable(STARTED, { cards: CARDS, space }))
  send({ type: 'slot', loadout: [LOTUS] })
  scene.onDrawn()
  await nextTick()
  finishAll()
  ;[icon] = stage.holding(HandIcon)
  ;[divider] = stage.holding(HandDivider)
  emitSfx.mockClear()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('your hand scene', () => {
  test('a tap on the icon opens the hand with one sound, moving everything together', async () => {
    const { y: tucked } = stage.pose_of('Lotus')
    expect(belowScreen([divider, ...handCards()])).toBe(true)

    await tap(icon)

    const moves = [PIKE, 'Lotus', divider, ...handCards()].flatMap((name) => stage.moves_of(name))
    expect(moves.map((move) => move.duration())).toEqual(Array(7).fill(0.3))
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

    await tap(PIKE)
    expect(stage.moves_of(PIKE)[0].duration()).toBe(0.3)
    finishAll()

    expect(stage.pose_of(PIKE)).toEqual(RESTING)
    expect(firstArgs(emitSfx)).toEqual([])
    expect(offered()).toEqual([undefined, false])
    expect(belowScreen([divider, ...handCards()])).toBe(true)
    expect(belowScreen([icon])).toBe(false)

    await tap(PIKE)
    expect(stage.moves_of(PIKE)[0].duration()).toBe(0.15)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('a selected animal comes back selected, with Play and its line hidden meanwhile', async () => {
    await tapAndFinish(PIKE)
    expect(offered()).toEqual(['Play', true])

    await tapAndFinish(icon)
    expect(stage.pose_of(PIKE)).toEqual(OPEN)
    expect(offered()).toEqual([undefined, false])

    await tap(PIKE)
    expect(stage.moves_of(PIKE)[0].duration()).toBe(0.3)
    finishAll()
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
