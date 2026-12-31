import type { Loadout } from '../round'
import type { HeldPowerUp, Run } from './types'

export function unslottedOf({ power_ups }: Run, loadout: Loadout): readonly HeldPowerUp[] {
  const slotted = loadout.map(({ id }) => id)

  return power_ups.filter(({ id }) => !slotted.includes(id))
}
