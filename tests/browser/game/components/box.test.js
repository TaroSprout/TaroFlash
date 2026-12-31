import '@/styles/main.css'
import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { LID_RISE } from '@/game/components/box/size'
import { motionStoreStub } from '@tests/fixtures/motion'
import { Box } from '@tests/support/game/components/box/box'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const WOODS = ['honey', 'brick', 'walnut', 'pale']
const ROLES = ['rim', 'lid', 'grain', 'front', 'joint', 'inside', 'end']
const GROUPS = [{ name: 'Food' }, { name: 'Animals' }, { name: 'Travel' }, { name: 'Weather' }]

const MOCKED_WIDTH = 291.39
const MOCKED_LID = { left: 11.02, top: -415.89, width: 269.45 }
const MOCKED_NAME = { middle: -34.53, height: 35.47 }
const MOCKED_FAR_END = { left: 12.39, top: 10.99, width: 266.7, height: 13.8 }
const MOCKED_LID_SHADOW = { left: -2.04, top: -339.31, width: 269.49, height: 380.1 }
const MOCKED_DIVIDERS = [55.79, 140.79, 226.79, 312.79, 398.92].map((top) => ({
  left: 19.19,
  top,
  width: 253,
  bottom: 467.79
}))
const MOCKED_RUNS = [
  { left: 26.24, top: 86.79, width: 240.92, height: 207.46 },
  { left: 25.87, top: 171.79, width: 241.67, height: 208.79 },
  { left: 25.48, top: 257.79, width: 242.45, height: 210.13 },
  { left: 25.11, top: 343.79, width: 243.2, height: 211.5 },
  { left: 24.74, top: 429.93, width: 243.95, height: 212.86 }
]

let box

function mountBox(wood, lid = 'ajar') {
  box = Box.mount({ props: { name: 'Biology', wood, lid, loose: true }, attachTo: document.body })
}

function mountOpenedBox(wood) {
  const props = {
    name: 'Biology',
    wood,
    lid: 'up',
    groups: GROUPS,
    loose: true
  }
  box = Box.mount({ props, attachTo: document.body })
}

function paint({ element }) {
  const { color, fill, stroke } = getComputedStyle(element)

  return { color, fill, stroke }
}

function sharedPaint(wood) {
  mountBox(wood)
  const { lid, cards, shadow } = box
  const paints = [lid.ink, lid.name, shadow, ...cards].map(paint)
  box.unmount()

  return paints
}

function lidFill(wood) {
  mountBox(wood)
  const { fill } = paint(box.lid.wood)
  box.unmount()

  return fill
}

function openedCardPaints(wood) {
  mountOpenedBox(wood)
  const paints = box.cards.map(paint)
  box.unmount()

  return paints
}

function rectOf({ element }) {
  return element.getBoundingClientRect()
}

function liftOfLid() {
  return rectOf(box.root).top - rectOf(box.lid.wood).top
}

function rectFromBody(part) {
  const body = rectOf(box.root)
  const { left, top, width, height } = rectOf(part)
  const from_body = { left: left - body.left, top: top - body.top, width, height }

  return {
    ...from_body,
    middle: from_body.top + height / 2,
    bottom: from_body.top + height
  }
}

function expectDrawnAt(part, mocked) {
  const drawn = rectFromBody(part)

  for (const [side, size] of Object.entries(mocked))
    expect(Math.abs(drawn[side] - size), side).toBeLessThan(0.1)
}

function nameOnLid() {
  const { top, height } = rectOf(box.lid.name)

  return { height, middle: top + height / 2 - rectOf(box.lid.wood).top }
}

function framesOfSlide(measure) {
  const nudges = document.getAnimations()
  const [slide] = box.lid_slides
  const steps = Array.from({ length: 31 }, (_, index) => index * 10)
  nudges.forEach((nudge) => nudge.pause())

  return steps.map((ms) => {
    nudges.forEach((nudge) => (nudge.currentTime = ms))
    slide.pause(Math.max(0, ms / 1000 - slide.delay()))

    return measure()
  })
}

function roleColor(role) {
  const { element } = box.root
  element.style.color = `var(--box-${role})`

  return getComputedStyle(element).color
}

afterEach(() => document.body.replaceChildren())

describe('box', () => {
  test.each(WOODS)('gives %s a colour for every part', (wood) => {
    mountBox(wood)
    const style = getComputedStyle(box.root.element)
    const colors = ROLES.map((role) => style.getPropertyValue(`--box-${role}`))
    box.unmount()

    expect(colors.filter((color) => CSS.supports('color', color))).toHaveLength(ROLES.length)
  })

  test('paints every wood its own lid', () => {
    expect(new Set(WOODS.map(lidFill)).size).toBe(WOODS.length)
  })

  test('keeps the ink, name, shadow and cards the same in every wood', () => {
    const [honey, ...others] = WOODS.map(sharedPaint)
    const [ink, name, shadow, card] = honey

    expect(ink.fill).toBe('rgb(31, 22, 19)')
    expect(name.color).toBe('rgb(31, 22, 19)')
    expect(shadow.fill).toBe('rgba(4, 18, 15, 0.45)')
    expect(card).toMatchObject({ fill: 'rgb(233, 216, 180)', stroke: 'rgb(207, 186, 142)' })
    expect(others).toEqual([honey, honey, honey])
  })

  test.each(WOODS)('opened in %s, paints its dividers, names and run shadows to match', (wood) => {
    mountOpenedBox(wood)
    const { fill: lid } = paint(box.lid.wood)
    const inside = roleColor('inside')
    const joint = roleColor('joint')
    const dividers = box.dividers.map((divider) => paint(divider).fill)
    const names = box.divider_names.map((name) => paint(name).color)
    const shades = box.run_shades.map((shade) => paint(shade).fill)
    box.unmount()

    expect(new Set(dividers)).toEqual(new Set([lid]))
    expect(names).toEqual(GROUPS.map(() => inside))
    expect(new Set(shades)).toEqual(new Set([joint]))
  })

  test('keeps the opened cards the same in every wood', () => {
    const [honey, ...others] = WOODS.map(openedCardPaints)

    expect(honey[0]).toMatchObject({ fill: 'rgb(233, 216, 180)', stroke: 'rgb(207, 186, 142)' })
    expect(others).toEqual([honey, honey, honey])
  })

  test.each([
    ['shut', 0],
    ['ajar', 79.78],
    ['up', 328.27]
  ])("with its lid %s, holds the lid's top %f above the body's", (lid, raised) => {
    mountBox('honey', lid)

    expect(liftOfLid()).toBeCloseTo(raised, 1)
  })

  test.each(['shut', 'ajar'])(
    'with its lid %s and hovered, nudges its lid up and shows a pointer',
    async (lid) => {
      mountBox('honey', lid)
      const resting = rectOf(box.lid.wood).top

      await userEvent.hover(box.root.element)

      await expect.poll(() => resting - rectOf(box.lid.wood).top).toBeCloseTo(10, 1)
      expect(getComputedStyle(box.root.element).cursor).toBe('pointer')
    }
  )

  test('selected off the centre while hovered, its lid never falls, even once it leaves the pointer', async () => {
    mountBox('honey', 'shut')
    await userEvent.hover(box.root.element)
    await expect.poll(liftOfLid).toBeCloseTo(10, 1)

    await box.setProps({ is_off_centre: true })
    box.root.element.style.translate = '600px'
    await userEvent.unhover(box.root.element)
    document.getAnimations().forEach((nudge) => nudge.finish())
    expect(liftOfLid()).toBeCloseTo(10, 1)

    await box.setProps({ lid: 'ajar', is_off_centre: false })
    const lifts = framesOfSlide(liftOfLid)

    expect(lifts[0]).toBeCloseTo(10, 1)
    expect(lifts.at(-1)).toBeCloseTo(LID_RISE.ajar, 1)
    lifts.slice(1).forEach((height, index) => expect(height).toBeGreaterThan(lifts[index] - 0.1))
  })

  test('opening from ajar, its lid only ever rises and its body stays put', async () => {
    mountBox('honey', 'ajar')
    const resting = rectOf(box.root)

    await box.setProps({ lid: 'up', groups: GROUPS, loose: true })
    const frames = framesOfSlide(() => ({ lift: liftOfLid(), body: rectOf(box.root) }))
    const lifts = frames.map(({ lift }) => lift)

    expect(lifts[0]).toBeCloseTo(LID_RISE.ajar, 1)
    expect(lifts.at(-1)).toBeCloseTo(LID_RISE.up, 1)
    lifts.slice(1).forEach((lift, index) => expect(lift).toBeGreaterThanOrEqual(lifts[index]))
    frames.forEach(({ body }) => expect(body).toEqual(resting))
  })

  test('opened at its mocked size, draws every part where the mock has it', () => {
    mountOpenedBox('honey')
    const { style } = box.root.element
    style.transformOrigin = '0 0'
    style.transform = `scale(${MOCKED_WIDTH / rectOf(box.root).width})`

    expectDrawnAt(box.root, { left: 0, top: 0, width: MOCKED_WIDTH, height: 564.88 })
    expectDrawnAt(box.lid.wood, MOCKED_LID)
    expectDrawnAt(box.lid.name, MOCKED_NAME)
    expectDrawnAt(box.far_end, MOCKED_FAR_END)
    expectDrawnAt(box.lid_shadow, MOCKED_LID_SHADOW)
    expect(box.dividers).toHaveLength(MOCKED_DIVIDERS.length)
    box.dividers.forEach((divider, index) => expectDrawnAt(divider, MOCKED_DIVIDERS[index]))
    box.run_shades.forEach((shade, index) => expectDrawnAt(shade, MOCKED_RUNS[index]))
  })

  test.each([
    ['shut', 0],
    ['ajar', 0],
    ['up', 1]
  ])(
    "with its lid %s, shows the lid's shadow behind the box at opacity %i, and its shade on the cards the other way",
    (lid, opacity) => {
      mountBox('honey', lid)

      expect(Number(getComputedStyle(box.lid_shadow.element).opacity)).toBeCloseTo(opacity)
      expect(Number(getComputedStyle(box.lid_shade.element).opacity)).toBeCloseTo(1 - opacity)
    }
  )

  test('with its lid up and hovered, leaves the lid where it is and shows no pointer', async () => {
    mountOpenedBox('honey')

    await userEvent.hover(box.root.element)

    expect(box.root.element.matches(':hover')).toBe(true)
    expect(document.getAnimations()).toEqual([])
    expect(liftOfLid()).toBeCloseTo(LID_RISE.up, 1)
    expect(getComputedStyle(box.root.element).cursor).toBe('auto')
  })

  test('closed, writes its name larger and lower on the lid', () => {
    mountBox('honey', 'ajar')
    const selected = nameOnLid()
    box.unmount()
    mountBox('honey', 'shut')
    const closed = nameOnLid()

    expect(closed.height / selected.height).toBeCloseTo(1.11, 2)
    expect(closed.middle - selected.middle).toBeCloseTo(8.4, 1)
  })
})
