import { describe, test, expect } from 'vite-plus/test'
import { dealLine } from '@/game/scenes/session/deal-line'
import { ANIMALS } from '@/game/session/run/animals'

const TARGET = { text: '1,200', tone: 'target' }

function thoughtsOf(animal) {
  return dealLine(animal, 1200, 195).thoughts
}

describe('dealLine', () => {
  test('gives each thought its own line, with the target in its own tone', () => {
    expect(dealLine('the_pike', 1200, 195)).toEqual({
      thoughts: [[{ text: 'The Pike is worth a rare card.' }], [{ text: 'It takes ' }, TARGET]],
      over: 195
    })
  })

  test('keeps the words on both sides of a target in the middle', () => {
    expect(thoughtsOf('the_hare')).toEqual([
      [{ text: 'The Hare asks ' }, TARGET, { text: ' and leaves nothing.' }]
    ])
  })

  test.each(ANIMALS)('%s names its target once, with no period after a closing one', (animal) => {
    const phrases = thoughtsOf(animal).flat()
    const targets = phrases.filter(({ tone }) => tone === 'target')

    expect(targets).toEqual([TARGET])
    expect(phrases.map(({ text }) => text)).not.toContain('.')
  })
})
