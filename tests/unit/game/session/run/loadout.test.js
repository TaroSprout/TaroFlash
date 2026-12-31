import { describe, test, expect } from 'vite-plus/test'
import { gainPowerUp, gainSlot, loadoutOf, openRun } from '@/game/session/run'

const FIXED_RANDOM = () => 0

const FOOL = { id: 1, key: 'the_fool', level: 1 }
const STRONG_FOOL = { id: 2, key: 'the_fool', level: 3 }
const RAM = { id: 3, key: 'the_ram', level: 2 }
const LOTUS = { id: 4, key: 'lotus', level: 1 }

const FOOL_ID = 1
const STRONG_FOOL_ID = 2
const RAM_ID = 3
const LOTUS_ID = 4
const UNKNOWN_ID = 99

function collected() {
  return [FOOL, STRONG_FOOL, RAM, LOTUS].reduce(gainPowerUp, openRun(FIXED_RANDOM))
}

describe('loadoutOf', () => {
  test('keeps the order the copies were picked in, each with its id', () => {
    expect(loadoutOf(collected(), [RAM_ID, FOOL_ID])).toEqual([RAM, FOOL])
  })

  test('brings the level of the copy picked', () => {
    expect(loadoutOf(collected(), [STRONG_FOOL_ID])).toEqual([STRONG_FOOL])
  })

  test('slots two copies of one power-up', () => {
    expect(loadoutOf(collected(), [FOOL_ID, STRONG_FOOL_ID])).toEqual([FOOL, STRONG_FOOL])
  })

  test('slots a copy picked twice once, taking one slot', () => {
    const picked = [FOOL_ID, FOOL_ID, RAM_ID, LOTUS_ID]

    expect(loadoutOf(collected(), picked)).toEqual([FOOL, RAM, LOTUS])
  })

  test('leaves out an unknown id without using up a slot', () => {
    const picked = [UNKNOWN_ID, FOOL_ID, RAM_ID, LOTUS_ID]

    expect(loadoutOf(collected(), picked)).toEqual([FOOL, RAM, LOTUS])
  })

  test('leaves out picks past the slots until a slot is gained', () => {
    const run = collected()
    const picked = [FOOL_ID, STRONG_FOOL_ID, RAM_ID, LOTUS_ID]

    expect(loadoutOf(run, picked)).toEqual([FOOL, STRONG_FOOL, RAM])
    expect(loadoutOf(gainSlot(run), picked)).toEqual([FOOL, STRONG_FOOL, RAM, LOTUS])
  })

  test('leaves the copies on the run', () => {
    const run = collected()

    loadoutOf(run, [FOOL_ID, RAM_ID])

    expect(run).toEqual(collected())
  })

  test('never matches a removed copy to one gained afterwards', () => {
    const run = collected()
    const power_ups = run.power_ups.filter(({ id }) => id !== LOTUS_ID)
    const regained = gainPowerUp({ ...run, power_ups }, LOTUS)

    expect(regained.power_ups.at(-1).id).toBe(LOTUS_ID + 1)
    expect(loadoutOf(regained, [LOTUS_ID])).toEqual([])
  })
})
