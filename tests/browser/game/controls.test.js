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

let game, onTap, onSwipe

function openSession() {
  const placement = { ...UNDER_POUCH, tilt: 0, scale: 1, depth: 0 }
  const card = { id: 'card', component: Block, props: { name: 'card' }, placement, onTap, onSwipe }
  const openScene = () => ({ arrangement: shallowRef([card]) })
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
  openSession()
})

afterEach(() => {
  game.unmount()
  _resetGestureState()
})

describe('an object under the pouch', () => {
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
