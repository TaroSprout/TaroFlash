import { describe, test, expect } from 'vite-plus/test'
import { createConductor } from '@/game/music/conductor'
import { PASSAGES } from '@/game/music/passage'
import dark from '@/game/music/passages/dark'
import home from '@/game/music/passages/home'
import nearly_empty from '@/game/music/passages/nearly-empty'
import open from '@/game/music/passages/open'
import { seeded } from '@tests/helpers/seeded'

const TICK = 0.2
const HOURS = 20
const LAST_SWELL_SECONDS = 6.5

function listen() {
  const heard = []
  const notes = []
  const spied = PASSAGES.map((passage) => ({
    ...passage,
    way: {
      ...passage.way,
      begin: () => {
        const play = passage.way.begin()

        return (turn) => {
          if (turn.index === 0) heard.push({ passage, has_tune: turn.has_tune })
          return play(turn)
        }
      }
    }
  }))
  const conductor = createConductor(spied, seeded(7))
  conductor.begin('table', 0)

  for (let now = 0; now < HOURS * 3600; now += TICK) {
    const before = heard.length
    const due = conductor.notesDue(now)
    notes.push(...due.map((note) => ({ ...note, passage: heard.at(-1).passage })))
    if (heard.length > before) heard.at(-1).at = Math.min(...due.map(({ at }) => at))
  }

  return { heard, notes }
}

const { heard, notes } = listen()
const ends = notes.filter(({ lasts }) => lasts === LAST_SWELL_SECONDS).map(({ at }) => at)
const spells = ends.slice(1).map((end, i) => {
  const passages = heard.filter(({ at }) => at > ends[i] && at < end)

  return { passages, quiet_from: ends[i], quiet_to: passages[0].at }
})

describe('the conductor', () => {
  test('plays two or three passages a spell', () => {
    const counts = new Set(spells.map(({ passages }) => passages.length))

    expect(counts).toEqual(new Set([2, 3]))
  })

  test('never plays the same passage twice in a row', () => {
    const repeats = heard.filter(({ passage }, i) => passage === heard[i - 1]?.passage)

    expect(repeats).toEqual([])
  })

  test('rests 30 to 55 seconds, from 4 seconds after the last chord', () => {
    const rests = spells.map(({ quiet_from, quiet_to }) => quiet_to - quiet_from - 4)

    expect(Math.min(...rests)).toBeGreaterThanOrEqual(30)
    expect(Math.max(...rests)).toBeLessThan(55.1)
  })

  test('leaves stray notes in the quiet, and none in its last 5 seconds', () => {
    for (const { quiet_from, quiet_to } of spells) {
      const strays = notes.filter(({ at }) => at > quiet_from + 1 && at < quiet_to)

      expect(strays.length).toBeGreaterThan(0)
      expect(strays.at(-1).at).toBeLessThan(quiet_to - 4.9)
    }
  })

  test('plays the tune in about 45% of passages', () => {
    const share = heard.filter(({ has_tune }) => has_tune).length / heard.length

    expect(share).toBeGreaterThan(0.4)
    expect(share).toBeLessThan(0.5)
  })

  test.each([
    ['Home', home, 1.4, 1.6],
    ['Open', open, 0.4, 0.6],
    ['Dark', dark, 2.95, 3.05],
    ['Nearly empty', nearly_empty, 0, 0]
  ])('swells the strings as often as %s asks', (_, passage, least, most) => {
    const swells = notes.filter(({ lasts }) => lasts && lasts !== LAST_SWELL_SECONDS)
    const swells_in = swells.filter((note) => note.passage === passage).length
    const times_heard = heard.filter((playing) => playing.passage === passage).length

    expect(swells_in / times_heard).toBeGreaterThanOrEqual(least)
    expect(swells_in / times_heard).toBeLessThanOrEqual(most)
  })

  test.each([
    ['Home', home, 15 / 46],
    ['Open', open, 12 / 46],
    ['Dark', dark, 7 / 46],
    ['Nearly empty', nearly_empty, 12 / 46]
  ])('plays %s its share of the time', (_, passage, share) => {
    const times_heard = heard.filter((playing) => playing.passage === passage).length

    expect(Math.abs(times_heard / heard.length - share)).toBeLessThan(0.04)
  })

  test('carries on from now after a stall, without bunching up what it missed', () => {
    const conductor = createConductor(PASSAGES, seeded(7))
    conductor.begin('table', 0)
    conductor.notesDue(0)

    const late = conductor.notesDue(500)

    expect(late.length).toBeLessThan(8)
    expect(late.every(({ at }) => at >= 499)).toBe(true)
  })
})
