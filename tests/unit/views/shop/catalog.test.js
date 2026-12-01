import { describe, test, expect } from 'vite-plus/test'
import { SHOP_LISTINGS } from '@shared/shop'
import { SHOP_CATALOG } from '@/views/shop/catalog'
import { PALETTES } from '@/utils/palette/registry'
import { REWARD_FINISHES } from '@/components/rewards'

const ICONS = import.meta.glob('@/assets/icons/*.svg')

function iconExists(name) {
  return Object.keys(ICONS).some((path) => path.endsWith(`/icons/${name}.svg`))
}

describe('SHOP_CATALOG', () => {
  test('follows the shop listing order', () => {
    expect(SHOP_CATALOG.map((item) => item.key)).toEqual(SHOP_LISTINGS.map(({ item }) => item.key))
  })

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s carries its item declaration',
    (key, listing) => {
      const entry = SHOP_CATALOG.find((candidate) => candidate.key === key)

      expect(entry).toMatchObject(listing.item)
    }
  )

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s carries its listing cost',
    (key, listing) => {
      const entry = SHOP_CATALOG.find((candidate) => candidate.key === key)

      expect(entry.cost).toBe(listing.cost)
    }
  )

  test.each([
    ['reprieve', { icon: 'stopwatch', palette: 'teal', finish: 'foil' }],
    ['ascendant', { icon: 'flame', palette: 'pink', finish: 'foil' }]
  ])('%s carries its icon and appearance', (key, expected) => {
    const item = SHOP_CATALOG.find((entry) => entry.key === key)

    expect({
      icon: item.icon,
      palette: item.appearance.palette,
      finish: item.appearance.finish
    }).toEqual(expected)
  })

  test.each(SHOP_CATALOG.map((item) => [item.key, item]))(
    '%s names an icon in the icon set',
    (_, item) => {
      expect(iconExists(item.icon)).toBe(true)
    }
  )

  test.each(SHOP_CATALOG.map((item) => [item.key, item]))(
    '%s uses a defined palette and reward finish',
    (_, item) => {
      expect(Object.keys(PALETTES)).toContain(item.appearance.palette)
      expect(REWARD_FINISHES).toContain(item.appearance.finish)
    }
  )
})
