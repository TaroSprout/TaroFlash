import { describe, test, expect } from 'vite-plus/test'
import { TRAIT_ICONS } from '@/components/items'

const ICONS = import.meta.glob('@/assets/icons/*.svg')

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
    const paths = Object.keys(ICONS)

    expect(paths.some((path) => path.endsWith(`/icons/${icon}.svg`))).toBe(true)
  })
})
