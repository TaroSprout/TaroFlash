import { describe, test, expect } from 'vite-plus/test'
import { ITEMS } from '@shared/items'
import { ITEM_PRESENTATIONS, presentationOf } from '@/components/items'
import { PALETTES } from '@/utils/palette/registry'
import { FINISHES } from '@/utils/finish'

const ICONS = import.meta.glob('@/assets/icons/*.svg')

function iconExists(name) {
  return Object.keys(ICONS).some((path) => path.endsWith(`/icons/${name}.svg`))
}

describe('item presentations', () => {
  test('gives every item a presentation', () => {
    expect(Object.keys(ITEM_PRESENTATIONS).sort()).toEqual(ITEMS.map(({ key }) => key).sort())
  })

  test.each([
    ['reprieve', { icon: 'stopwatch', palette: 'teal', finish: 'foil' }],
    ['ascendant', { icon: 'flame', palette: 'pink', finish: 'foil' }],
    ['reshuffle', { icon: 'card-flip', palette: 'green', finish: 'foil' }]
  ])('%s carries its icon and appearance', (key, expected) => {
    const presentation = presentationOf(key)

    expect({
      icon: presentation.icon,
      palette: presentation.appearance.palette,
      finish: presentation.appearance.finish
    }).toEqual(expected)
  })

  test.each(ITEMS.map(({ key }) => [key]))('%s names an icon in the icon set', (key) => {
    expect(iconExists(presentationOf(key).icon)).toBe(true)
  })

  test.each(ITEMS.map(({ key }) => [key]))('%s uses a defined palette and finish', (key) => {
    const { appearance } = presentationOf(key)

    expect(Object.keys(PALETTES)).toContain(appearance.palette)
    expect(Object.keys(FINISHES)).toContain(appearance.finish)
  })
})
