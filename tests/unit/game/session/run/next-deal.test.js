import { describe, test, expect } from 'vite-plus/test'
import { ANIMALS } from '@/game/session/run/animals'
import { nextDeal } from '@/game/session/run/next-deal'
import { shuffle } from '@/utils/shuffle'

const FIXED_RANDOM = () => 0

describe('nextDeal', () => {
  test('deals one animal off the top and leaves the rest in order', () => {
    expect(nextDeal(['the_owl', 'the_fox', 'the_bat'], FIXED_RANDOM)).toEqual({
      dealt: [{ kind: 'animal', animal: 'the_owl' }],
      animals_left: ['the_fox', 'the_bat']
    })
  })

  test('shuffles all 12 again once the deck is empty', () => {
    const [animal, ...rest] = shuffle(ANIMALS, FIXED_RANDOM)

    expect(nextDeal([], FIXED_RANDOM)).toEqual({
      dealt: [{ kind: 'animal', animal }],
      animals_left: rest
    })
    expect(rest).toHaveLength(11)
  })
})
