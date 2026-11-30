import { describe, test, expect } from 'vite-plus/test'
import { SHOP_ITEMS } from '@/views/shop/catalog'
import { ownedCountOf } from '@/views/shop/owned-counts'
import { PALETTES } from '@/utils/palette/registry'
import { REWARD_FINISHES } from '@/components/rewards'

const ICONS = import.meta.glob('@/assets/icons/*.svg')

function iconExists(name) {
  return Object.keys(ICONS).some((path) => path.endsWith(`/icons/${name}.svg`))
}

describe('SHOP_ITEMS', () => {
  test('lists reprieve first, then ascendant', () => {
    expect(SHOP_ITEMS.map((item) => item.id)).toEqual(['reprieve', 'ascendant'])
  })

  test('gives every item a unique id', () => {
    const ids = SHOP_ITEMS.map((item) => item.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  test.each([
    ['reprieve', { icon: 'stopwatch', cost: 20, palette: 'teal', finish: 'foil' }],
    ['ascendant', { icon: 'flame', cost: 15, palette: 'pink', finish: 'foil' }]
  ])('%s carries its icon, cost and appearance', (id, expected) => {
    const item = SHOP_ITEMS.find((entry) => entry.id === id)

    expect({
      icon: item.icon,
      cost: item.cost,
      palette: item.appearance.palette,
      finish: item.appearance.finish
    }).toEqual(expected)
  })

  test.each(SHOP_ITEMS.map((item) => [item.id, item]))(
    '%s names an icon in the icon set',
    (_, item) => {
      expect(iconExists(item.icon)).toBe(true)
    }
  )

  test.each(SHOP_ITEMS.map((item) => [item.id, item]))(
    '%s uses a defined palette and reward finish',
    (_, item) => {
      expect(Object.keys(PALETTES)).toContain(item.appearance.palette)
      expect(REWARD_FINISHES).toContain(item.appearance.finish)
    }
  )

  test.each(SHOP_ITEMS.map((item) => [item.id, item]))(
    '%s costs a positive whole number',
    (_, item) => {
      expect(Number.isInteger(item.cost)).toBe(true)
      expect(item.cost).toBeGreaterThan(0)
    }
  )
})

describe('ownedCountOf', () => {
  test.each(SHOP_ITEMS.map((item) => [item.id]))('reports zero owned for %s', (id) => {
    expect(ownedCountOf(id)).toBe(0)
  })
})
