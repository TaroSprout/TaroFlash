import {
  gainFortune,
  gainMoon,
  gainPowerUp,
  openRun,
  type HeldPowerUp,
  type Run
} from '@/game/session/run'

const SAMPLE_POWER_UPS: Omit<HeldPowerUp, 'id'>[] = [
  { key: 'the_fool', level: 1 },
  { key: 'old_willow', level: 1 },
  { key: 'lotus', level: 1 },
  { key: 'the_ram', level: 1 }
]

const SAMPLE_FORTUNE = 12

export const SAMPLE_BEADS = 1234

export function sampleRun(): Run {
  const opened = openRun()
  const funded = gainFortune(opened, SAMPLE_FORTUNE)
  const moonlit = gainMoon(funded, 'full_moon')

  return SAMPLE_POWER_UPS.reduce(gainPowerUp, moonlit)
}
