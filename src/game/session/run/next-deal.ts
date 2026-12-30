import { shuffle, type Random } from '@/utils/shuffle'
import { ANIMALS, type AnimalKey } from './animals'
import type { Run } from './types'

export function nextDeal(
  animals_left: readonly AnimalKey[],
  random: Random
): Pick<Run, 'dealt' | 'animals_left'> {
  const deck = animals_left.length ? animals_left : shuffle(ANIMALS, random)
  const [animal, ...rest] = deck

  return { dealt: [{ kind: 'animal', animal }], animals_left: rest }
}
