import { defineMoon, type Moon, type MoonCard } from './define.ts'

export const FULL_MOON_DAYS = 21

const newMoon = defineMoon({
  key: 'new_moon',
  raise_percent: 100,
  matches: (card) => card.is_new
})

const fullMoon = defineMoon({
  key: 'full_moon',
  raise_percent: 100,
  matches: (card) => card.before_interval >= FULL_MOON_DAYS
})

const waningMoon = defineMoon({
  key: 'waning_moon',
  raise_percent: 100,
  matches: (card) => card.overdue
})

const eclipse = defineMoon({
  key: 'eclipse',
  raise_percent: 100,
  matches: (card) => card.hard
})

const blueMoon = defineMoon({
  key: 'blue_moon',
  raise_percent: 100,
  matches: (card) => card.foil
})

const crescent = defineMoon({
  key: 'crescent',
  raise_percent: 20,
  matches: () => true
})

export const MOONS = [newMoon, fullMoon, waningMoon, eclipse, blueMoon, crescent] as const

export type MoonKey = (typeof MOONS)[number]['key']

export const AWARDABLE_MOONS = [newMoon, fullMoon, waningMoon, eclipse, crescent] as const

export type AwardableMoonKey = (typeof AWARDABLE_MOONS)[number]['key']

export const MOON_BY_KEY: Readonly<Record<MoonKey, Moon<MoonKey>>> = {
  [newMoon.key]: newMoon,
  [fullMoon.key]: fullMoon,
  [waningMoon.key]: waningMoon,
  [eclipse.key]: eclipse,
  [blueMoon.key]: blueMoon,
  [crescent.key]: crescent
}

export function knownMoons(value: unknown): MoonKey[] {
  return Array.isArray(value) ? value.filter(isMoonKey) : []
}

export function moonPercent(card: MoonCard, moons: readonly MoonKey[]): number {
  const matching = moons.map((key) => MOON_BY_KEY[key]).filter((moon) => moon.matches(card))

  return matching.reduce((sum, moon) => sum + moon.raise_percent, 0)
}

function isMoonKey(value: unknown): value is MoonKey {
  return typeof value === 'string' && Object.hasOwn(MOON_BY_KEY, value)
}
