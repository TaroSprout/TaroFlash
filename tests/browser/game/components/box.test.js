import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { Box } from '@tests/support/game/components/box/box'

const WOODS = ['honey', 'brick', 'walnut', 'pale']
const ROLES = ['rim', 'lid', 'grain', 'front', 'joint', 'inside']

let box

function mountBox(wood) {
  box = Box.mount({ props: { name: 'Biology', wood, look: 'selected' }, attachTo: document.body })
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
})
