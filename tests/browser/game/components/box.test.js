import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { Box } from '@tests/support/game/components/box/box'

const WOODS = ['honey', 'brick', 'walnut', 'pale']
const ROLES = ['rim', 'lid', 'grain', 'front', 'joint', 'inside', 'end']
const GROUPS = [{ name: 'Food' }, { name: 'Animals' }, { name: 'Travel' }, { name: 'Weather' }]

let box

function mountBox(wood) {
  box = Box.mount({ props: { name: 'Biology', wood, look: 'selected' }, attachTo: document.body })
}

function mountOpenedBox(wood) {
  const props = { name: 'Biology', wood, look: 'opened', groups: GROUPS, loose: true }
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
})
