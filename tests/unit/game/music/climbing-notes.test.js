import { describe, test, expect } from 'vite-plus/test'
import open from '@/game/music/passages/open'
import { seeded } from '@tests/helpers/seeded'

const LOWEST_START = 60
const HIGHEST_START = 70
const HIGHEST_ANSWER = 93
const OCTAVE = 12
const LOW_RING = 1.5
const LOW_KEY = 58
const TIMES = 200

function playThrough({ play = open.way.begin(), random = seeded(7), has_tune = false } = {}) {
  return open.chords.map((chord, index) =>
    play({ chord, index, beat: open.beat, has_tune, random })
  )
}

function climbOf(notes) {
  return notes.filter(({ layer, ring }) => layer === 'piano' && ring !== LOW_RING)
}

function answersOf(notes) {
  return notes.filter(({ layer }) => layer === 'tune')
}

function pairsOf(chords) {
  const firsts = chords.filter((_, index) => index % 2 === 0)

  return firsts.map((first, i) => [first, chords[i * 2 + 1]])
}

function manyTimes(options) {
  const random = seeded(7)

  return Array.from({ length: TIMES }, () => playThrough({ ...options, random }))
}

describe('the climbing notes', () => {
  test('climb five notes over every two chords, one every two beats', () => {
    for (const [first, second] of manyTimes().flatMap(pairsOf)) {
      const climb = [...climbOf(first), ...climbOf(second)]
      const keys = climb.map(({ key }) => key)
      const beats = climb.map(({ at }) => Math.floor(at / open.beat))

      expect(beats).toEqual([0, 2, 4, 0, 2])
      expect(keys).toEqual([...new Set(keys)].sort((a, b) => a - b))
    }
  })

  test('start low again on every pair', () => {
    const starts = manyTimes()
      .flatMap(pairsOf)
      .map(([first]) => climbOf(first)[0].key)

    expect(Math.min(...starts)).toBeGreaterThanOrEqual(LOWEST_START)
    expect(Math.max(...starts)).toBeLessThanOrEqual(HIGHEST_START)
  })

  test('keep two playings apart when they take turns', () => {
    const alone = [playThrough({ random: seeded(7) }), playThrough({ random: seeded(8) })]
    const plays = [open.way.begin(), open.way.begin()]
    const randoms = [seeded(7), seeded(8)]
    const turns = open.chords.map((chord, index) =>
      plays.map((play, i) =>
        play({ chord, index, beat: open.beat, has_tune: false, random: randoms[i] })
      )
    )

    expect(turns.map(([notes]) => notes)).toEqual(alone[0])
    expect(turns.map(([, notes]) => notes)).toEqual(alone[1])
  })

  test('answer every fourth chord with the tune on', () => {
    const answers = playThrough({ has_tune: true }).map(answersOf)

    expect(answers.map(({ length }) => length)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1])
  })

  test('answer an octave up, or on the same key where that would pass A6', () => {
    const phrase_ends = manyTimes({ has_tune: true }).flatMap((chords) =>
      chords.filter((_, index) => index % 4 === 3)
    )

    for (const notes of phrase_ends) {
      const last_key = climbOf(notes).at(-1).key
      const [answer] = answersOf(notes)
      const octave_up = last_key + OCTAVE

      expect(answer.key).toBe(octave_up > HIGHEST_ANSWER ? last_key : octave_up)
    }
  })

  test('leave the answer out with the tune off', () => {
    const layers = playThrough()
      .flat()
      .map(({ layer }) => layer)

    expect(new Set(layers)).toEqual(new Set(['piano']))
  })

  test('have a low Bb3 under chords 1, 5 and 9', () => {
    const lows = playThrough().flatMap((notes, index) =>
      notes.filter(({ ring }) => ring === LOW_RING).map(({ key }) => ({ chord: index + 1, key }))
    )

    expect(lows).toEqual([1, 5, 9].map((chord) => ({ chord, key: LOW_KEY })))
  })
})
