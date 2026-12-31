import '@/styles/main.css'
import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { h, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { countNumberWidth } from '@/game/components/count/size'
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

const BLOCK_SIZE = { width: 60, height: 60 }
const SCREEN = { width: 390, height: 844 }
const DESKTOP = { width: 1440, height: 900 }
const DUO_LANDSCAPE = { width: 951, height: 669 }
const DUO_PORTRAIT = { width: 669, height: 951 }
const DUO_CLOSED = { width: 466, height: 678 }
const DUO_SIDEBAR = { right: 84 }
const POUCH_ART_LEFT = 18
const SHORT = 'It got 120.'
const WRAPS_ONCE = 'The Pike is worth a rare card.'
const LONG = 'The Toad asked for a great deal more than anyone at this table could have given.'
const UNDER_BUBBLE = { x: 150, y: 50 }
const LEFT_OF_BUBBLE = { x: 40, y: 60 }
const UNDER_POUCH = { x: 350, y: 60 }
const LEFT_OF_POUCH = { x: 150, y: 100 }
const UNDER_COUNT = { x: 330, y: 142 }
const LEFT_OF_COUNT = { x: 150, y: 142 }
const COUNTS = { beads: 1234, fortune: 12 }
const OVERLAPS = [
  ['an object under', undefined, 0],
  ['a floating object over', BLOCK_SIZE, 1]
]
const FOOT = { x: 195, y: 780 }
const CLEAR_OF_BUTTON = { x: 20, y: 600 }

let game, report, onTap, onSwipe, onPress

function measurementFor(screen, insets = {}) {
  return measurementOf(screen.width, insets, { viewport_height: screen.height })
}

async function measure(screen, insets = {}) {
  await page.viewport(screen.width, screen.height)
  const start = (onMeasure) => {
    report = onMeasure
    report(measurementFor(screen, insets))
  }
  createLayoutContext({ start, stop: vi.fn() })
}

function openSession(spot, options = {}) {
  const { action = null, line = null, counts = null, screen = SCREEN, spread_card } = options
  const placement = { ...spot, tilt: 0, scale: 1, depth: 0 }
  const look = { component: Block, props: { name: 'card' }, spread_card }
  const card = { id: 'card', ...look, placement, onTap, onSwipe }
  const scene = {
    arrangement: shallowRef([card]),
    action: shallowRef(action),
    line: shallowRef(line),
    counts: shallowRef(counts)
  }
  const openScene = () => scene
  const opens_at = { at: 'session', box_id: 'spanish' }
  const style = { width: `${screen.width}px`, height: `${screen.height}px` }

  game = Game.mount_within(() => h('div', { style }, h(GameComponent, { opens_at, openScene })), {
    attachTo: document.body
  })
}

async function say(text, { over, cards_right, screen = SCREEN, insets } = {}) {
  await measure(screen, insets)
  const line = { thoughts: [[{ text }]], over: over ?? screen.width / 2, cards_right }
  openSession(FOOT, { line, screen })
}

async function showCounts(counts, { screen = SCREEN, insets } = {}) {
  await measure(screen, insets)
  openSession(FOOT, { counts, screen })
}

function widestLine() {
  const rects = game.controls.bubble.phrases.flatMap(({ element }) => [...element.getClientRects()])
  const widths = rects.map(({ width }) => width)

  return Math.max(...widths)
}

function spareWidth() {
  const { element } = game.controls.bubble.body
  const { paddingLeft, paddingRight } = getComputedStyle(element)

  return element.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - widestLine()
}

function rectOf(section) {
  return section.element.getBoundingClientRect()
}

function drawnPouchLeft() {
  return rectOf(game.fixtures.pouch.root).left + POUCH_ART_LEFT
}

function offBy(actual, expected) {
  return Math.abs(actual - expected)
}

function middleOf(el) {
  const { left, right, top, bottom } = el.getBoundingClientRect()

  return { x: (left + right) / 2, y: (top + bottom) / 2 }
}

beforeAll(registerMotionEases)

beforeEach(async () => {
  await measure(SCREEN)

  onTap = vi.fn()
  onSwipe = vi.fn()
  onPress = vi.fn()
})

afterEach(() => {
  game.unmount()
  _resetGestureState()
})

describe.each(OVERLAPS)('%s the pouch', (_, spread_card, layer) => {
  beforeEach(() => openSession(UNDER_POUCH, { spread_card }))

  test('has its middle where they overlap', () => {
    const { x, y } = middleOf(game.stage.object('card'))
    const pouch = game.fixtures.pouch.root.element.getBoundingClientRect()

    expect(x).toBeGreaterThan(pouch.left)
    expect(x).toBeLessThan(pouch.right)
    expect(y).toBeGreaterThan(pouch.top)
    expect(y).toBeLessThan(pouch.bottom)
    expect(game.stage.layers.indexOf('card')).toBe(layer)
  })

  test('is tapped by a real click where they overlap', async () => {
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

describe('the counts', () => {
  test.each([
    ['desktop', DESKTOP, {}],
    ['the open Duo in landscape', DUO_LANDSCAPE, {}],
    ['the open Duo in portrait', DUO_PORTRAIT, {}],
    ['the closed Duo', DUO_CLOSED, DUO_SIDEBAR],
    ['a phone', SCREEN, {}]
  ])('line up under the pouch on %s', async (_, screen, insets) => {
    await showCounts(COUNTS, { screen, insets })
    const { counts, pouch } = game.fixtures
    const { top } = rectOf(pouch.root)
    const icons = counts.map(({ drawing }) => middleOf(drawing.element))
    const number_ends = counts.map(({ number }) => rectOf(number).right)

    expect(icons).toHaveLength(2)
    expect(offBy(icons[0].y - top, 170)).toBeLessThanOrEqual(1)
    expect(offBy(icons[1].y - top, 204)).toBeLessThanOrEqual(1)
    for (const { x } of icons) expect(offBy(screen.width - x, 24)).toBeLessThanOrEqual(1)
    for (const end of number_ends) expect(offBy(screen.width - end, 46)).toBeLessThanOrEqual(1)
  })

  test('grow to the left as a number gets longer', async () => {
    await showCounts({ beads: 1234567, fortune: 12 })
    const [beads, fortune] = game.fixtures.counts.map(({ number }) => rectOf(number))

    expect(offBy(beads.right, fortune.right)).toBeLessThanOrEqual(1)
    expect(beads.left).toBeLessThan(fortune.left)
    expect(beads.width).toBeLessThanOrEqual(countNumberWidth(1234567))
    expect(fortune.width).toBeLessThanOrEqual(countNumberWidth(12))
  })
})

describe.each(OVERLAPS)('%s a count', (_, spread_card, layer) => {
  beforeEach(() => openSession(UNDER_COUNT, { counts: COUNTS, spread_card }))

  test('has its middle where they overlap', () => {
    const { x, y } = middleOf(game.stage.object('card'))
    const [beads] = game.fixtures.counts
    const { left, right, top, bottom } = rectOf(beads.root)

    expect(x).toBeGreaterThan(left)
    expect(x).toBeLessThan(right)
    expect(y).toBeGreaterThan(top)
    expect(y).toBeLessThan(bottom)
    expect(game.stage.layers.indexOf('card')).toBe(layer)
  })

  test('is tapped by a real click where they overlap', async () => {
    await userEvent.click(game.stage.object('card'))

    expect(onTap).toHaveBeenCalledTimes(1)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  test('is swiped by a real drag that starts on it', async () => {
    await userEvent.dragAndDrop(game.stage.object('card'), game.stage.root.element, {
      targetPosition: LEFT_OF_COUNT,
      steps: 5
    })

    expect(onSwipe.mock.calls).toEqual([['left']])
    expect(onTap).not.toHaveBeenCalled()
  })
})

describe('the dealer’s bubble', () => {
  test.each([
    ['a short line on desktop', SHORT, DESKTOP, {}],
    ['a long line on desktop', LONG, DESKTOP, {}],
    ['a short line on the closed Duo', SHORT, DUO_CLOSED, DUO_SIDEBAR],
    ['a long line on the closed Duo', LONG, DUO_CLOSED, DUO_SIDEBAR]
  ])('has the top of its tail 7px down for %s', async (_, text, screen, insets) => {
    await say(text, { screen, insets })

    expect(offBy(rectOf(game.controls.bubble.tail).top, 7)).toBeLessThanOrEqual(1)
  })

  test('has its body start 16px below the camera cutout', async () => {
    await say(SHORT, { insets: { top: 59 } })

    expect(offBy(rectOf(game.controls.bubble.body).top, 64)).toBeLessThanOrEqual(1)
  })

  test('is centred over its card when there is room', async () => {
    await say(SHORT, { screen: DESKTOP, over: 600, cards_right: 300 })
    const { x } = middleOf(game.controls.bubble.body.element)

    expect(offBy(x, 600)).toBeLessThanOrEqual(1)
  })

  test('moves right to stay 12px clear of the cards at the top left', async () => {
    await say(SHORT, { screen: DESKTOP, over: 600, cards_right: 590 })

    expect(offBy(rectOf(game.controls.bubble.body).left, 602)).toBeLessThanOrEqual(1)
  })

  test('stops 8px short of the drawn pouch, even when that covers the cards', async () => {
    const cards_right = 280
    await say(SHORT, { cards_right })
    const { left, right } = rectOf(game.controls.bubble.body)

    expect(offBy(drawnPouchLeft() - right, 8)).toBeLessThanOrEqual(1)
    expect(left).toBeLessThan(cards_right)
  })

  test('wraps a long line on a phone, between the screen’s edge and the pouch', async () => {
    await say(LONG)
    const { left, right } = rectOf(game.controls.bubble.body)
    const [thought] = game.controls.bubble.thoughts

    expect(thought.element.clientHeight).toBeGreaterThan(25)
    expect(left).toBeGreaterThanOrEqual(8)
    expect(offBy(drawnPouchLeft() - right, 8)).toBeLessThanOrEqual(1)
  })
})

describe('the width of the dealer’s bubble', () => {
  test.each([
    ['one line', SHORT],
    ['a wrapped line', WRAPS_ONCE],
    ['a line wrapped many times', LONG]
  ])('is its words plus its padding for %s', async (_, text) => {
    await say(text)

    expect(offBy(spareWidth(), 0)).toBeLessThanOrEqual(3)
  })

  test('grows with its words when the screen widens', async () => {
    await say(WRAPS_ONCE)
    const [thought] = game.controls.bubble.thoughts
    expect(thought.element.clientHeight).toBe(50)

    await page.viewport(DESKTOP.width, DESKTOP.height)
    report(measurementFor(DESKTOP))

    await expect.poll(() => thought.element.clientHeight).toBe(25)
    expect(offBy(spareWidth(), 0)).toBeLessThanOrEqual(3)
  })

  test('follows its words when their font finishes loading', async () => {
    await say(SHORT)
    const [thought] = game.controls.bubble.thoughts
    thought.element.style.fontFamily = 'monospace'
    expect(offBy(spareWidth(), 0)).toBeGreaterThan(3)

    document.fonts.dispatchEvent(new Event('loadingdone'))

    expect(offBy(spareWidth(), 0)).toBeLessThanOrEqual(3)
  })
})

describe('an object under the dealer’s bubble', () => {
  beforeEach(() => {
    const line = { thoughts: [[{ text: SHORT }]], over: UNDER_BUBBLE.x }
    openSession(UNDER_BUBBLE, { line })
  })

  test('has its middle covered by it', () => {
    const { x, y } = middleOf(game.stage.object('card'))
    const { left, right, top, bottom } = rectOf(game.controls.bubble.body)

    expect(x).toBeGreaterThan(left)
    expect(x).toBeLessThan(right)
    expect(y).toBeGreaterThan(top)
    expect(y).toBeLessThan(bottom)
  })

  test('is tapped by a real click through it', async () => {
    await userEvent.click(game.stage.object('card'))

    expect(onTap).toHaveBeenCalledTimes(1)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  test('is swiped by a real drag that starts on it', async () => {
    await userEvent.dragAndDrop(game.stage.object('card'), game.stage.root.element, {
      targetPosition: LEFT_OF_BUBBLE,
      steps: 5
    })

    expect(onSwipe.mock.calls).toEqual([['left']])
    expect(onTap).not.toHaveBeenCalled()
  })
})

describe('the action’s button', () => {
  beforeEach(() => openSession(FOOT, { action: { label: 'Collect', spot: FOOT, onPress } }))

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
