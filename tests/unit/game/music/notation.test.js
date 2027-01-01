import { describe, test, expect } from 'vite-plus/test'
import { readScore } from '@/game/music/notation'

describe('readScore', () => {
  test('reads chords, late changes and the tune', () => {
    const score = `
      A2 A3 D4>C#4 E4 | E5@1x3 C#5@4x3
      Bb2 Bb3 D4 A4   | -
    `

    expect(readScore(score)).toEqual([
      {
        keys: [45, 57, 62, 64],
        late_keys: [45, 57, 61, 64],
        tune: [
          { key: 76, beat: 0 },
          { key: 73, beat: 3 }
        ]
      },
      { keys: [46, 58, 62, 69], late_keys: [46, 58, 62, 69], tune: [] }
    ])
  })

  test('reads a chord with no tune half as an empty tune', () => {
    const [chord] = readScore('Bb2 Bb3 D4 A4')

    expect(chord).toEqual({ keys: [46, 58, 62, 69], late_keys: [46, 58, 62, 69], tune: [] })
  })
})
