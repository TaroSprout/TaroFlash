import type { AwardableMoonKey } from '@shared/moons'
import type { HeldPowerUp, Run } from './types'

export function gainPowerUp(run: Run, { key, level }: Omit<HeldPowerUp, 'id'>): Run {
  const gained = { id: run.next_id, key, level }

  return { ...run, power_ups: [...run.power_ups, gained], next_id: run.next_id + 1 }
}

export function gainMoon(run: Run, moon: AwardableMoonKey): Run {
  return { ...run, moons: [...run.moons, moon] }
}

export function gainSlot(run: Run): Run {
  return { ...run, slots: run.slots + 1 }
}

export function gainFortune(run: Run, amount: number): Run {
  return { ...run, fortune: run.fortune + amount }
}
