import { describe, test, expect } from 'vite-plus/test'
import { isBossStage, roundLookOf } from '@/views/study-session/session-round/round-look'

describe('roundLookOf', () => {
  test('gives the opening rounds the looks the mock draws', () => {
    expect(roundLookOf(1)).toEqual({ kind: 'ordinary', palette: 'red', window: 'arch', tilt: -2 })
    expect(roundLookOf(2)).toEqual({
      kind: 'ordinary',
      palette: 'teal',
      window: 'porthole',
      tilt: 1.5
    })
    expect(roundLookOf(3)).toEqual({ kind: 'boss', boss: 'night-crown' })
    expect(roundLookOf(4)).toEqual({ kind: 'ordinary', palette: 'blue', window: 'leaf', tilt: -1 })
    expect(roundLookOf(5)).toEqual({ kind: 'ordinary', palette: 'pink', window: 'window', tilt: 2 })
    expect(roundLookOf(6)).toEqual({ kind: 'boss', boss: 'gilt-edge' })
  })

  test('skips the bosses when counting through the ordinary looks', () => {
    expect(roundLookOf(7)).toEqual({ kind: 'ordinary', palette: 'green', window: 'arch', tilt: -2 })
    expect(roundLookOf(8)).toMatchObject({ palette: 'orange', window: 'porthole' })
    expect(roundLookOf(10)).toMatchObject({ palette: 'yellow', window: 'leaf' })
    expect(roundLookOf(11)).toMatchObject({ palette: 'red', window: 'window' })
  })

  test('cycles the three boss looks by boss number', () => {
    const bosses = [3, 6, 9, 12].map((stage) => roundLookOf(stage).boss)

    expect(bosses).toEqual(['night-crown', 'gilt-edge', 'wax-seal', 'night-crown'])
  })
})

describe('isBossStage', () => {
  test('marks every third stage as a boss', () => {
    const stages = [1, 2, 3, 4, 5, 6].filter(isBossStage)

    expect(stages).toEqual([3, 6])
  })
})
