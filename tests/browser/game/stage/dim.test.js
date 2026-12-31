import '@/styles/main.css'
import { test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { cdp } from 'vite-plus/test/browser'
import { motionStoreStub } from '@tests/fixtures/motion'
import { GameStage } from '@tests/support/game/stage/stage'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const CARDS = ['box', 'book', 'cup']
const PLACE = { x: 60, y: 60, tilt: 0, scale: 1 }

let stage

function spread(is_floating) {
  return CARDS.map((id, depth) => ({
    id,
    component: () => id,
    placement: { ...PLACE, depth },
    is_floating
  }))
}

function float(is_floating) {
  return stage.setProps({ arrangement: spread(is_floating) })
}

function opacity() {
  return Number(getComputedStyle(stage.dim.element).opacity)
}

function isPartway() {
  return opacity() > 0 && opacity() < 1
}

function emulateMotion(value) {
  const features = [{ name: 'prefers-reduced-motion', value }]

  return cdp().send('Emulation.setEmulatedMedia', { features })
}

beforeEach(() => {
  stage = GameStage.mount({ props: { arrangement: spread(false) }, attachTo: document.body })
})

afterEach(async () => {
  stage.unmount()
  await emulateMotion('')
})

test.each([
  ['in', true, 1],
  ['out', false, 0]
])('fades %s as three cards cross it', async (_, is_floating, end) => {
  await float(!is_floating)
  await expect.poll(opacity).toBe(1 - end)

  await float(is_floating)
  await expect.poll(isPartway, { interval: 10 }).toBe(true)
  await expect.poll(opacity).toBe(end)
})

test('changes at once with reduced motion', async () => {
  await emulateMotion('reduce')

  await float(true)
  expect(opacity()).toBe(1)

  await float(false)
  expect(opacity()).toBe(0)
})
