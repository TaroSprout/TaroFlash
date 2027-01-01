import { describe, test, expect } from 'vite-plus/test'
import { playCrackle } from '@/game/music/crackle'
import { seeded } from '@tests/helpers/seeded'

const SLOT = 0.2
const SLOTS = (5 * 3600) / SLOT

function listen() {
  const crackle = playCrackle(seeded(7))

  return Array.from({ length: SLOTS }, () => crackle.next().value)
}

const slots = listen()
const bursts = slots.map(({ notes }) => notes).filter((notes) => notes.length > 0)
const sparks = bursts.flat()

function expectWithin(values, least, most) {
  const sorted = values.toSorted((a, b) => a - b)

  expect(sorted[0]).toBeGreaterThanOrEqual(least)
  expect(sorted.at(-1)).toBeLessThanOrEqual(most)
}

describe('the crackle', () => {
  test('bursts in about 16% of its fifths of a second', () => {
    const share = bursts.length / SLOTS

    expect(slots.every(({ lasts }) => lasts === SLOT)).toBe(true)
    expect(share).toBeGreaterThan(0.15)
    expect(share).toBeLessThan(0.17)
  })

  test('throws one to five sparks a burst', () => {
    const counts = new Set(bursts.map((burst) => burst.length))

    expect(counts).toEqual(new Set([1, 2, 3, 4, 5]))
  })

  test('starts each burst inside its slot, with its sparks close together', () => {
    const starts = bursts.map(([first]) => first.at)
    const gaps = bursts.flatMap((burst) => burst.slice(1).map(({ at }, i) => at - burst[i].at))

    expectWithin(starts, 0, SLOT)
    expectWithin(gaps, 0.0149, 0.1401)
  })

  test('keeps every spark soft and near the middle', () => {
    expectWithin(
      sparks.map(({ loudness }) => loudness),
      0.08,
      0.5
    )
    expectWithin(
      sparks.map(({ pan }) => pan),
      -0.35,
      0.35
    )
  })

  test('throws a whole burst from one side', () => {
    expect(bursts.every((burst) => burst.every(({ pan }) => pan === burst[0].pan))).toBe(true)
  })

  test('uses all four clips', () => {
    expect(new Set(sparks.map(({ clip }) => clip))).toEqual(new Set([0, 1, 2, 3]))
  })
})
