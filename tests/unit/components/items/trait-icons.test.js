import { describe, test, expect } from 'vite-plus/test'
import { TRAIT_ICONS } from '@/components/items'

const ICONS = import.meta.glob('@/assets/icons/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default'
})

const sourceOf = (icon) => ICONS[`/src/assets/icons/${icon}.svg`]

describe('TRAIT_ICONS', () => {
  test('gives each card trait its icon', () => {
    expect(TRAIT_ICONS).toEqual({
      learning: 'star',
      mature: 'tree-2',
      hard: 'torch',
      overdue: 'stopwatch'
    })
  })

  test.each(Object.values(TRAIT_ICONS))('%s is in the icon set', (icon) => {
    expect(sourceOf(icon)).toContain('<svg')
  })

  test.each(Object.values(TRAIT_ICONS))('%s scales to any size instead of cropping', (icon) => {
    const [tag] = sourceOf(icon).match(/<svg[^>]*>/)

    expect(tag).toContain('viewBox=')
    expect(tag).not.toMatch(/\s(width|height)=/)
  })
})
