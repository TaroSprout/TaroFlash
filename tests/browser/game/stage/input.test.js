import '@/styles/main.css'
import { describe, test, expect, beforeAll, afterEach, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { h } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { GameStage } from '@tests/support/game/stage/stage'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const Block = {
  props: ['name'],
  render() {
    return h('div', { style: { width: '60px', height: '60px' } }, this.name)
  }
}

const SPOTS = { box: { x: 60, y: 60 }, book: { x: 200, y: 60 }, cup: { x: 200, y: 200 } }

let stage

function stacked(names, actions) {
  return names.map((id, depth) => ({
    id,
    component: Block,
    props: { name: id },
    placement: { ...SPOTS[id], tilt: 0, scale: 1, depth },
    ...actions[id]
  }))
}

function rounded(x, y) {
  return { x: Math.round(x), y: Math.round(y) }
}

beforeAll(registerMotionEases)

afterEach(() => {
  stage.unmount()
  _resetGestureState()
})

describe('dragging with a real mouse', () => {
  test('an object brought to the front mid-drag stays with the pointer and is swiped', async () => {
    const box = { onTap: vi.fn(), onSwipe: vi.fn() }
    const lost_capture = vi.fn()
    const travels = []
    const poses = []
    let origin

    stage = GameStage.mount({
      props: {
        arrangement: stacked(['box', 'book', 'cup'], { box }),
        style: { width: '300px', height: '300px' }
      },
      attachTo: document.body
    })
    const el = stage.object('box')

    el.addEventListener('lostpointercapture', () => lost_capture(travels.length))
    el.addEventListener('pointerdown', ({ clientX, clientY }) => {
      origin = { x: clientX, y: clientY }
      const arrangement = stacked(['book', 'cup', 'box'], { box })
      document.addEventListener('pointermove', () => stage.setProps({ arrangement }), {
        once: true
      })
      document.addEventListener('pointermove', follow)
    })

    function follow({ clientX, clientY }) {
      const { x, y } = stage.pose_of('box')
      travels.push(rounded(clientX - origin.x, clientY - origin.y))
      poses.push(rounded(x - SPOTS.box.x, y - SPOTS.box.y))
    }

    await userEvent.dragAndDrop(el, stage.object('cup'), { steps: 5, force: true })

    expect(lost_capture).toHaveBeenCalledWith(1)
    expect(stage.object('box')).toBe(el)
    expect(travels.at(-1)).toEqual({ x: 140, y: 140 })
    expect(poses).toEqual(travels)
    expect(box.onSwipe.mock.calls).toEqual([['right']])
    expect(box.onTap).not.toHaveBeenCalled()
  })
})
