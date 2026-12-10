import { describe, test, expect } from 'vite-plus/test'
import { ITEMS } from '@shared/items'
import { ITEM_PRESENTATIONS, POWERUP_DIVISIONS, presentationOf } from '@/components/items'

const ICONS = import.meta.glob('@/assets/icons/*.svg')

function iconExists(name) {
  return Object.keys(ICONS).some((path) => path.endsWith(`/icons/${name}.svg`))
}

describe('item presentations', () => {
  test('gives every item a presentation', () => {
    expect(Object.keys(ITEM_PRESENTATIONS).sort()).toEqual(ITEMS.map(({ key }) => key).sort())
  })

  test.each([
    ['redemption', { icon: 'stopwatch', palette: 'teal', division: 'horizon' }],
    ['hot_hand', { icon: 'flame', palette: 'pink', division: 'chevron-field' }],
    ['beginners_luck', { icon: 'card-add', palette: 'blue', division: 'cropped-disc' }],
    ['steady_hand', { icon: 'clock', palette: 'purple', division: 'concentric-rings' }],
    ['draw_again', { icon: 'card-flip', palette: 'green', division: 'vertical-mirror' }],
    ['grit', { icon: 'hammer', palette: 'orange', division: 'harlequin' }],
    ['long_shot', { icon: 'shooting-star', palette: 'red', division: 'rainbow-arches' }],
    ['consolation', { icon: 'symbol-hearts', palette: 'purple', division: 'wave' }]
  ])('%s carries its deck card', (key, expected) => {
    expect(presentationOf(key)).toEqual(expected)
  })

  test('gives every item its own division', () => {
    const divisions = ITEMS.map(({ key }) => presentationOf(key).division)

    expect(new Set(divisions).size).toBe(ITEMS.length)
    divisions.forEach((division) => expect(POWERUP_DIVISIONS).toContain(division))
  })

  test.each(ITEMS.map(({ key }) => [key]))('%s names an icon in the icon set', (key) => {
    expect(iconExists(presentationOf(key).icon)).toBe(true)
  })
})
