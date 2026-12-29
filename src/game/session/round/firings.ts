import { POWER_UPS } from './power-ups'
import type { DealtCard, Firing, Round } from './types'

export function firingsOn({ loadout }: Pick<Round, 'loadout'>, card: DealtCard): Firing[] {
  return loadout.flatMap(({ key, level }, slot) => {
    const { fires, raise_percent } = POWER_UPS[key]

    return fires(card) ? [{ slot, percent: raise_percent[level] }] : []
  })
}
