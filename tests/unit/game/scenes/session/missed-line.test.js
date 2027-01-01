import { describe, test, expect } from 'vite-plus/test'
import { missedThoughts } from '@/game/scenes/session/missed-line'

describe('missedThoughts', () => {
  test('says what the animal asked, then what it got rounded down, with only the target toned', () => {
    expect(missedThoughts({ animal: 'the_crow', target: 1200, score: 980.9 })).toEqual([
      [{ text: 'The Crow asked ' }, { text: '1,200', tone: 'target' }],
      [{ text: 'It got 980.' }]
    ])
  })

  test('says a score of nothing as 0', () => {
    const [, got] = missedThoughts({ animal: 'the_pike', target: 300, score: 0 })

    expect(got).toEqual([{ text: 'It got 0.' }])
  })
})
