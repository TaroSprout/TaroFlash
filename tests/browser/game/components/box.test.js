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

let box

function mountBox(wood, lid = 'ajar') {
  box = Box.mount({ props: { name: 'Biology', wood, lid }, attachTo: document.body })
}

function mountOpenedBox(wood) {
  const props = {
    name: 'Biology',
    wood,
    lid: 'up',
    contents: 'groups',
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

function nameOnLid() {
  const { top, height } = rectOf(box.lid.name)

  return { height, middle: top + height / 2 - rectOf(box.lid.wood).top }
}

function liftsWhileOpening(lift) {
  const nudges = document.getAnimations()
  const [slide] = box.lid_slides
  const steps = Array.from({ length: 31 }, (_, index) => index * 10)
  nudges.forEach((nudge) => nudge.pause())

  return steps.map((ms) => {
    nudges.forEach((nudge) => (nudge.currentTime = ms))
    slide.pause(Math.max(0, ms / 1000 - slide.delay()))

    return lift()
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
    expect(card).toMatchObject({ fill: 'rgb(233, 216, 180)', stroke: 'rgb(185, 155, 105)' })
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
    ['ajar', LID_RISE.ajar]
  ])("with its lid %s, holds the lid's top %f above the body's", (lid, raised) => {
    mountBox('honey', lid)

    expect(rectOf(box.root).top - rectOf(box.lid.wood).top).toBeCloseTo(raised, 1)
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
    const lift = () => rectOf(box.root).top - rectOf(box.lid.wood).top
    await userEvent.hover(box.root.element)
    await expect.poll(lift).toBeCloseTo(10, 1)

    await box.setProps({ is_off_centre: true })
    box.root.element.style.translate = '600px'
    await userEvent.unhover(box.root.element)
    document.getAnimations().forEach((nudge) => nudge.finish())
    expect(lift()).toBeCloseTo(10, 1)

    await box.setProps({ lid: 'ajar', is_off_centre: false })
    const lifts = liftsWhileOpening(lift)

    expect(lifts[0]).toBeCloseTo(10, 1)
    expect(lifts.at(-1)).toBeCloseTo(LID_RISE.ajar, 1)
    lifts.slice(1).forEach((height, index) => expect(height).toBeGreaterThan(lifts[index] - 0.1))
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
