export type RoundWindow = 'arch' | 'porthole' | 'leaf' | 'window'

export type RoundBoss = 'night-crown' | 'gilt-edge' | 'wax-seal'

export type RoundLook =
  | { kind: 'ordinary'; palette: PaletteName; window: RoundWindow; tilt: number }
  | { kind: 'boss'; boss: RoundBoss }

const BOSS_EVERY = 3

const PALETTES: readonly PaletteName[] = [
  'red',
  'teal',
  'blue',
  'pink',
  'green',
  'orange',
  'yellow'
]

const FRAMINGS: readonly { window: RoundWindow; tilt: number }[] = [
  { window: 'arch', tilt: -2 },
  { window: 'porthole', tilt: 1.5 },
  { window: 'leaf', tilt: -1 },
  { window: 'window', tilt: 2 }
]

const BOSSES: readonly RoundBoss[] = ['night-crown', 'gilt-edge', 'wax-seal']

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}

export function roundLookOf(stage: number): RoundLook {
  if (isBossStage(stage)) return bossLookOf(stage)

  return ordinaryLookOf(stage)
}

function bossLookOf(stage: number): RoundLook {
  const boss_index = stage / BOSS_EVERY - 1

  return { kind: 'boss', boss: cycled(BOSSES, boss_index) }
}

function ordinaryLookOf(stage: number): RoundLook {
  const index = stage - Math.floor(stage / BOSS_EVERY) - 1
  const palette = cycled(PALETTES, index)
  const framing = cycled(FRAMINGS, index)

  return { kind: 'ordinary', palette, ...framing }
}

function cycled<T>(items: readonly T[], index: number): T {
  return items[index % items.length]
}
