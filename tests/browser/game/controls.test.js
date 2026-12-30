import '@/styles/main.css'
import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { h, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import GameComponent from '@/game/game.vue'
import { createLayoutContext } from '@/layout-context'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { Game } from '@tests/support/game/game'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const Block = {
  props: ['name'],
  render() {
    return h('div', { style: { width: '60px', height: '60px' } }, this.name)
  }
}

const SCREEN = { width: 390, height: 844 }
const UNDER_POUCH = { x: 350, y: 60 }
const LEFT_OF_POUCH = { x: 150, y: 100 }
const FOOT = { x: 195, y: 780 }
const CLEAR_OF_BUTTON = { x: 20, y: 600 }

let game, onTap, onSwipe, onPress

function openSession(spot, action = null) {
  const placement = { ...spot, tilt: 0, scale: 1, depth: 0 }
  const card = { id: 'card', component: Block, props: { name: 'card' }, placement, onTap, onSwipe }
  const openScene = () => ({ arrangement: shallowRef([card]), action: shallowRef(action) })
  const opens_at = { at: 'session', box_id: 'spanish' }
  const style = { width: `${SCREEN.width}px`, height: `${SCREEN.height}px` }

  game = Game.mount_within(() => h('div', { style }, h(GameComponent, { opens_at, openScene })), {
    attachTo: document.body
  })
}

function middleOf(el) {
  const { left, right, top, bottom } = el.getBoundingClientRect()

  return { x: (left + right) / 2, y: (top + bottom) / 2 }
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  await page.viewport(SCREEN.width, SCREEN.height)
  const measurement = measurementOf(SCREEN.width, {}, { viewport_height: SCREEN.height })
  createLayoutContext({ start: (report) => report(measurement), stop: vi.fn() })

  onTap = vi.fn()
  onSwipe = vi.fn()
  onPress = vi.fn()
})

afterEach(() => {
  game.unmount()
  _resetGestureState()
})

describe('an object under the pouch', () => {
  beforeEach(() => openSession(UNDER_POUCH))

  test('has its middle covered by it', () => {
    const { x, y } = middleOf(game.stage.object('card'))
    const pouch = game.controls.pouch.root.element.getBoundingClientRect()

    expect(x).toBeGreaterThan(pouch.left)
    expect(x).toBeLessThan(pouch.right)
    expect(y).toBeGreaterThan(pouch.top)
    expect(y).toBeLessThan(pouch.bottom)
  })

  test('is tapped by a real click through it', async () => {
    await userEvent.click(game.stage.object('card'))

    expect(onTap).toHaveBeenCalledTimes(1)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  test('is swiped by a real drag that starts on it', async () => {
    await userEvent.dragAndDrop(game.stage.object('card'), game.stage.root.element, {
      targetPosition: LEFT_OF_POUCH,
      steps: 5
    })

    expect(onSwipe.mock.calls).toEqual([['left']])
    expect(onTap).not.toHaveBeenCalled()
  })
})

describe('the action’s button', () => {
  beforeEach(() => openSession(FOOT, { label: 'Collect', spot: FOOT, onPress }))

  test('is one 44px line centred on its spot, at its full width', () => {
    const button = game.controls.action.root.element
    const word = document.createRange()
    word.selectNodeContents(game.controls.action.label.element)
    const { left, right, height } = button.getBoundingClientRect()
    const { x, y } = middleOf(button)

    expect(height).toBe(44)
    expect(word.getClientRects()).toHaveLength(1)
    expect(right - left).toBeGreaterThan(SCREEN.width - FOOT.x)
    expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth)
    expect(x).toBeCloseTo(FOOT.x, 0)
    expect(y).toBeCloseTo(FOOT.y, 0)
  })

  test('is all that a real click on it presses, with an object below', async () => {
    const below = middleOf(game.stage.object('card'))
    const button = middleOf(game.controls.action.root.element)
    expect(below.x).toBeCloseTo(button.x, 0)
    expect(below.y).toBeCloseTo(button.y, 0)

    await userEvent.click(game.controls.action.root.element)

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(onTap).not.toHaveBeenCalled()
    expect(onSwipe).not.toHaveBeenCalled()
  })

  test('moves nothing when a real drag starts on it', async () => {
    const rest = game.stage.pose_of('card')

    await userEvent.dragAndDrop(game.controls.action.root.element, game.stage.root.element, {
      targetPosition: CLEAR_OF_BUTTON,
      steps: 5
    })

    expect(game.stage.pose_of('card')).toEqual(rest)
    expect(game.stage.moves_of('card')).toEqual([])
    expect(onTap).not.toHaveBeenCalled()
    expect(onSwipe).not.toHaveBeenCalled()
    expect(onPress).not.toHaveBeenCalled()
  })
})
