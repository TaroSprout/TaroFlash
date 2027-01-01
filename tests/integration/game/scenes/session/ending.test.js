import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { registerMotionEases } from '@/utils/motion/eases'
import { formatCount } from '@/utils/number'
import { motionStoreStub } from '@tests/fixtures/motion'
import { dragBy } from '@tests/helpers/pointer'
import { laySessionTable } from '@tests/helpers/session-table'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const CARDS = ['a', 'b'].map((id) => ({ id, front_text: id, cover: 'teal' }))
const PHONE = { width: 400, height: 800, sidebar: 0 }
const ROTATED = { width: 800, height: 400, sidebar: 0 }
const FOOT = { x: 200, y: 736 }
const PASS = 80
const FAIL = -80

let stage, scene, space, live, send, onFinish

async function swipe(name, dx) {
  dragBy(stage.object(name), { x: dx, y: 0 }).up()
  await nextTick()
}

async function answerAll(dx) {
  send({ type: 'start' })
  await nextTick()
  for (const { id } of CARDS) await swipe(id, dx)
}

function offered() {
  return [scene.action.value, scene.line.value]
}

beforeAll(registerMotionEases)

beforeEach(() => {
  const dealt = [{ kind: 'animal', animal: 'the_pike' }]
  space = shallowRef(PHONE)
  onFinish = vi.fn()
  const table = laySessionTable({ dealt }, { cards: CARDS, space, onFinish })
  ;({ stage, scene, live, send } = table)
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('the ending', () => {
  test('offers nothing until the last card is answered', async () => {
    expect(offered()).toEqual([null, null])

    send({ type: 'start' })
    await nextTick()
    await swipe('a', FAIL)
    expect(offered()).toEqual([null, null])

    await swipe('b', FAIL)
    expect(offered()).not.toContain(null)
  })

  test('offers Collect after a cleared round, and the dealer says nothing', async () => {
    await answerAll(PASS)

    expect(scene.action.value).toMatchObject({ label: 'Collect', spot: FOOT })
    expect(scene.line.value).toBeNull()
  })

  test('offers Leave after a missed round, with what its animal asked and got', async () => {
    await answerAll(FAIL)

    const target = formatCount(live.value.session.result.target)
    expect(scene.action.value).toMatchObject({ label: 'Leave', spot: FOOT })
    expect(scene.line.value).toMatchObject({
      thoughts: [
        [{ text: 'The Pike asked ' }, { text: target, tone: 'target' }],
        [{ text: 'It got 0.' }]
      ],
      over: 200
    })
  })

  test.each([
    ['Collect', PASS],
    ['Leave', FAIL]
  ])('%s only says that the round is finished', async (label, dx) => {
    await answerAll(dx)
    expect(onFinish).not.toHaveBeenCalled()

    scene.action.value.onPress()

    expect(scene.action.value.label).toBe(label)
    expect(onFinish.mock.calls).toEqual([[]])
  })

  test('offers nothing for a round left before its first answer', async () => {
    send({ type: 'start' })
    send({ type: 'leave' })
    await nextTick()

    expect(live.value.session.phase).toBe('left')
    expect(offered()).toEqual([null, null])
  })

  test('keeps the button at the foot of the table when the screen turns', async () => {
    await answerAll(PASS)

    space.value = ROTATED

    expect(scene.action.value.spot).toEqual({ x: 400, y: 336 })
  })
})
