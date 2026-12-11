export type RoundWindow = 'arch' | 'porthole' | 'leaf' | 'window'

export type RoundBoss = 'night-crown' | 'gilt-edge' | 'wax-seal'

export type RoundName =
  | 'candle'
  | 'lone-deck'
  | 'ink-well'
  | 'paper-cranes'
  | 'crowned-moon'
  | 'night-owl'
  | 'old-bones'
  | 'sealed-letter'

export type RoundLook =
  | { kind: 'ordinary'; name: RoundName; palette: PaletteName; window: RoundWindow; tilt: number }
  | { kind: 'boss'; name: RoundName; boss: RoundBoss }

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

const ORDINARY_NAMES: readonly RoundName[] = ['candle', 'lone-deck', 'ink-well', 'paper-cranes']

const BOSS_NAMES: Record<RoundBoss, readonly RoundName[]> = {
  'night-crown': ['crowned-moon', 'night-owl'],
  'gilt-edge': ['old-bones'],
  'wax-seal': ['sealed-letter']
}

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}

export function roundLookOf(stage: number): RoundLook {
  if (isBossStage(stage)) return bossLookOf(stage)

  return ordinaryLookOf(stage)
}

function bossLookOf(stage: number): RoundLook {
  const boss_index = stage / BOSS_EVERY - 1
  const boss = cycled(BOSSES, boss_index)
  const lap = Math.floor(boss_index / BOSSES.length)
  const name = cycled(BOSS_NAMES[boss], lap)

  return { kind: 'boss', name, boss }
}

function ordinaryLookOf(stage: number): RoundLook {
  const index = stage - Math.floor(stage / BOSS_EVERY) - 1
  const palette = cycled(PALETTES, index)
  const framing = cycled(FRAMINGS, index)
  const name = cycled(ORDINARY_NAMES, index)

  return { kind: 'ordinary', name, palette, ...framing }
}

function cycled<T>(items: readonly T[], index: number): T {
  return items[index % items.length]
}
