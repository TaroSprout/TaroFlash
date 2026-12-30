import { gainPowerUp, openRun, type HeldPowerUp, type Run } from '@/game/session/run'

const SAMPLE_POWER_UPS: Omit<HeldPowerUp, 'id'>[] = [
  { key: 'the_fool', level: 1 },
  { key: 'old_willow', level: 1 },
  { key: 'lotus', level: 1 }
]

export function sampleRun(): Run {
  const opened = openRun()

  return SAMPLE_POWER_UPS.reduce(gainPowerUp, opened)
}
