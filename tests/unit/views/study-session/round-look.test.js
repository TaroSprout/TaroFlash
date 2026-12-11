import { describe, test, expect } from 'vite-plus/test'
import { isBossStage, roundLookOf } from '@/views/study-session/session-round/round-look'

describe('roundLookOf', () => {
  test('gives the opening rounds the looks the mock draws', () => {
    expect(roundLookOf(1)).toEqual({
      kind: 'ordinary',
      name: 'candle',
      palette: 'red',
      window: 'arch',
      tilt: -2
    })
    expect(roundLookOf(2)).toEqual({
      kind: 'ordinary',
      name: 'lone-deck',
      palette: 'teal',
      window: 'porthole',
      tilt: 1.5
    })
    expect(roundLookOf(3)).toEqual({ kind: 'boss', name: 'crowned-moon', boss: 'night-crown' })
    expect(roundLookOf(4)).toEqual({
      kind: 'ordinary',
      name: 'ink-well',
      palette: 'blue',
      window: 'leaf',
      tilt: -1
    })
    expect(roundLookOf(5)).toEqual({
      kind: 'ordinary',
      name: 'paper-cranes',
      palette: 'pink',
      window: 'window',
      tilt: 2
    })
    expect(roundLookOf(6)).toEqual({ kind: 'boss', name: 'old-bones', boss: 'gilt-edge' })
  })

  test('skips the bosses when counting through the ordinary looks', () => {
    expect(roundLookOf(7)).toMatchObject({ palette: 'green', window: 'arch', tilt: -2 })
    expect(roundLookOf(8)).toMatchObject({ palette: 'orange', window: 'porthole' })
    expect(roundLookOf(10)).toMatchObject({ palette: 'yellow', window: 'leaf' })
    expect(roundLookOf(11)).toMatchObject({ palette: 'red', window: 'window' })
  })

  test('cycles the three boss looks by boss number', () => {
    const bosses = [3, 6, 9, 12].map((stage) => roundLookOf(stage).boss)

    expect(bosses).toEqual(['night-crown', 'gilt-edge', 'wax-seal', 'night-crown'])
  })
})

describe('round names', () => {
  test('cycles the four ordinary names across the ordinary stages', () => {
    const names = [1, 2, 4, 5, 7].map((stage) => roundLookOf(stage).name)

    expect(names).toEqual(['candle', 'lone-deck', 'ink-well', 'paper-cranes', 'candle'])
  })

  test('names each boss for its look, alternating the two Night Crown names', () => {
    const names = [3, 6, 9, 12].map((stage) => roundLookOf(stage).name)

    expect(names).toEqual(['crowned-moon', 'old-bones', 'sealed-letter', 'night-owl'])
  })
})

describe('isBossStage', () => {
  test('marks every third stage as a boss', () => {
    const stages = [1, 2, 3, 4, 5, 6].filter(isBossStage)

    expect(stages).toEqual([3, 6])
  })
})
