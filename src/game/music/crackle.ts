import type { Random } from '@/utils/shuffle'
import { between } from './chance'
import type { Step } from './note'

export type Spark = { at: number; clip: number; loudness: number; pan: number }

export const SPARK_CLIPS = 4

const SLOT = 0.2
const BURSTS_PER_SECOND = 0.8
const MOST_SPARKS = 5
const GAP = { least: 0.015, most: 0.14 }
const LOUDNESS = { least: 0.08, most: 0.5 }
const PAN = { least: -0.35, most: 0.35 }

export function* playCrackle(random: Random): Generator<Step<Spark>> {
  while (true) {
    const has_burst = random() < BURSTS_PER_SECOND * SLOT

    yield { notes: has_burst ? burst(random) : [], lasts: SLOT }
  }
}

function burst(random: Random): Spark[] {
  const more_sparks = random() ** 2 * MOST_SPARKS
  const length = 1 + Math.floor(more_sparks)
  const pan = between(PAN, random)
  let next_at = random() * SLOT

  return Array.from({ length }, () => {
    const at = next_at
    next_at += between(GAP, random)
    const pick = random() * SPARK_CLIPS
    const loudness = between(LOUDNESS, random)

    return { at, clip: Math.floor(pick), loudness, pan }
  })
}
