import { describe, test, expect } from 'vite-plus/test'
import blueMoonBack from '@/game/components/moon-card/blue-moon-back.svg?url'
import blueMoonFront from '@/game/components/moon-card/blue-moon-front.svg?url'
import crescentBack from '@/game/components/moon-card/crescent-back.svg?url'
import crescentFront from '@/game/components/moon-card/crescent-front.svg?url'
import eclipseBack from '@/game/components/moon-card/eclipse-back.svg?url'
import eclipseFront from '@/game/components/moon-card/eclipse-front.svg?url'
import fullMoonBack from '@/game/components/moon-card/full-moon-back.svg?url'
import fullMoonFront from '@/game/components/moon-card/full-moon-front.svg?url'
import newMoonBack from '@/game/components/moon-card/new-moon-back.svg?url'
import newMoonFront from '@/game/components/moon-card/new-moon-front.svg?url'
import waningMoonBack from '@/game/components/moon-card/waning-moon-back.svg?url'
import waningMoonFront from '@/game/components/moon-card/waning-moon-front.svg?url'
import { MoonCard } from '@tests/support/game/components/moon-card/moon-card'

const MOONS = ['new_moon', 'crescent', 'full_moon', 'waning_moon', 'eclipse', 'blue_moon']

const LIT_SHAPES = {
  new_moon: ['fill-moon-card-dark', 'fill-moon-card-sliver', 'stroke-moon-card-edge'],
  crescent: ['fill-moon-card-dark', 'fill-moon-card-lit', 'stroke-moon-card-edge'],
  full_moon: ['fill-moon-card-lit'],
  waning_moon: ['fill-moon-card-dark', 'fill-moon-card-lit', 'stroke-moon-card-edge'],
  eclipse: ['fill-moon-card-lit', 'fill-moon-card-void'],
  blue_moon: ['fill-moon-card-blue']
}

const IDLE_SHAPES = {
  new_moon: ['fill-moon-card-phase-new'],
  crescent: ['fill-moon-card-phase-dark', 'fill-moon-card-phase-lit'],
  full_moon: ['fill-moon-card-phase-lit'],
  waning_moon: ['fill-moon-card-phase-dark', 'fill-moon-card-phase-lit'],
  eclipse: ['fill-moon-card-phase-lit', 'fill-moon-card-sky'],
  blue_moon: ['fill-moon-card-blue']
}

describe('moon card', () => {
  test.each([
    ['new_moon', 'New Moon', newMoonBack, newMoonFront],
    ['crescent', 'Crescent', crescentBack, crescentFront],
    ['full_moon', 'Full Moon', fullMoonBack, fullMoonFront],
    ['waning_moon', 'Waning Moon', waningMoonBack, waningMoonFront],
    ['eclipse', 'Eclipse', eclipseBack, eclipseFront],
    ['blue_moon', 'Blue Moon', blueMoonBack, blueMoonFront]
  ])('draws %s with its name and its own back and front art', (moon, name, back, front) => {
    const card = MoonCard.mount({ props: { moon } })

    expect(card.name.text()).toBe(name)
    expect(card.back.attributes('src')).toBe(back)
    expect(card.front.attributes('src')).toBe(front)
  })

  test('stacks the moon, back art, ring, front art and name in that order', () => {
    const card = MoonCard.mount({ props: { moon: 'eclipse' } })
    const layers = card.layers.map((layer) => layer.attributes('data-testid'))

    expect(layers).toEqual([
      'moon-card__moon',
      'moon-card__back',
      'moon-card__ring',
      'moon-card__front',
      'moon-card__name'
    ])
  })

  test.each(MOONS)('lights and enlarges only the %s phase on its own card', (moon) => {
    const { phases } = MoonCard.mount({ props: { moon } })
    const lit = phases.filter((phase) => phase.attr('data-active') === 'true')
    const idle = phases.filter((phase) => phase.attr('data-active') === 'false')
    const radius = (phase) => Number(phase.disc.attributes('r'))
    const largest_idle = Math.max(...idle.map(radius))

    expect(phases.map((phase) => phase.attr('data-moon'))).toEqual(MOONS)
    expect(lit.map((phase) => phase.attr('data-moon'))).toEqual([moon])
    expect(idle).toHaveLength(MOONS.length - 1)
    expect(radius(lit[0])).toBeGreaterThan(largest_idle)
  })

  test.each(MOONS)('draws the %s phase in its lit colours and the rest in idle ones', (moon) => {
    const { phases } = MoonCard.mount({ props: { moon } })
    const drawn = phases.map((phase) => phase.shapes.map((shape) => shape.attributes('class')))
    const expected = MOONS.map((key) => (key === moon ? LIT_SHAPES[key] : IDLE_SHAPES[key]))

    expect(drawn).toEqual(expected)
  })

  test.each([
    ['new_moon', 7],
    ['crescent', 7],
    ['full_moon', 7],
    ['waning_moon', 7],
    ['eclipse', 5],
    ['blue_moon', 7]
  ])('breaks the %s ring into %i segments', (moon, segments) => {
    const card = MoonCard.mount({ props: { moon } })

    expect(card.ring_line.attributes('d').match(/M/g)).toHaveLength(segments)
  })

  test('is as wide as a large card', () => {
    const card = MoonCard.mount({ props: { moon: 'crescent' } })

    expect(card.attr('style')).toContain('width: 314px')
  })

  test.each([
    ['dealt', false, 'shadow-dealt'],
    ['floating', true, 'shadow-floating']
  ])('casts only its %s shadow', (_, is_floating, shadow) => {
    const { root } = MoonCard.mount({ props: { moon: 'crescent', is_floating } })

    expect(root.classes().filter((name) => name.startsWith('shadow-'))).toEqual([shadow])
  })
})
