import type { Loadout } from '../round'
import type { HeldPowerUp, Run } from './types'

export function loadoutOf(run: Run, picked: readonly HeldPowerUp['id'][]): Loadout {
  const entries = run.power_ups.map((power_up) => [power_up.id, power_up] as const)
  const held = new Map(entries)
  const copies = [...new Set(picked)].flatMap((id) => held.get(id) ?? [])

  return copies.slice(0, run.slots).map(({ key, level }) => ({ key, level }))
}
