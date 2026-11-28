type Range = { min: number; max: number }

const PASS_CLIP_GAP: Range = { min: 5, max: 9 }
const HOT_STREAK_TARGET: Range = { min: 6, max: 10 }

export function seedOf(text: string): number {
  let hash = 0x811c9dc5

  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }

  return hash >>> 0
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0

    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function rollWithin(random: () => number, { min, max }: Range): number {
  const span = max - min + 1
  const value = random()

  return min + Math.floor(value * span)
}

export function passClipThresholds(session_id: string, pass_count: number): number[] {
  const seed = seedOf(`${session_id}:passes`)
  const random = seededRandom(seed)
  const thresholds: number[] = []
  let threshold = rollWithin(random, PASS_CLIP_GAP)

  while (threshold <= pass_count) {
    thresholds.push(threshold)
    threshold += rollWithin(random, PASS_CLIP_GAP)
  }

  return thresholds
}

export function hotStreakTarget(session_id: string): number {
  const seed = seedOf(`${session_id}:hot-streak`)
  const random = seededRandom(seed)

  return rollWithin(random, HOT_STREAK_TARGET)
}
