import { describe, test, expect } from 'vite-plus/test'
import dark from '@/game/music/passages/dark'
import { seeded } from '@tests/helpers/seeded'

const [A3, B_FLAT_3, A4, B_FLAT_4] = [57, 58, 69, 70]

function keysPlayed({ has_tune }) {
  const play = dark.way.begin()
  const random = seeded(7)
  const turns = dark.chords.map((chord, index) => ({ chord, index, beat: dark.beat }))

  return turns.map((turn) => play({ ...turn, has_tune, random }).map(({ key }) => key))
}

describe('the returning notes', () => {
  test('play a deep note and its octave on the odd chords', () => {
    const odd = keysPlayed({ has_tune: true }).filter((_, index) => index % 2 === 0)

    expect(odd).toEqual([
      [38, 50],
      [39, 51],
      [38, 50],
      [43, 55],
      [40, 52],
      [45, 57]
    ])
  })

  test('return to A3 then Bb3 on the even chords, turned round on the last', () => {
    const even = keysPlayed({ has_tune: false }).filter((_, index) => index % 2 === 1)
    const pair = [A3, B_FLAT_3]

    expect(even).toEqual([pair, pair, pair, pair, pair, [B_FLAT_3, A3]])
  })

  test('answer every fourth chord, an octave up, with the tune on', () => {
    const without = keysPlayed({ has_tune: false })
    const answers = keysPlayed({ has_tune: true }).map((keys, index) =>
      keys.slice(without[index].length)
    )

    expect(answers).toEqual([[], [], [], [B_FLAT_4], [], [], [], [B_FLAT_4], [], [], [], [A4]])
  })
})
