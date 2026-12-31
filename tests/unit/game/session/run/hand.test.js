import { describe, test, expect } from 'vite-plus/test'
import { gainPowerUp, loadoutOf, openRun, unslottedOf } from '@/game/session/run'

const FOOL = { id: 1, key: 'the_fool', level: 1 }
const SECOND_FOOL = { ...FOOL, id: 2 }
const RAM = { id: 3, key: 'the_ram', level: 2 }

function unslottedAfter(picked) {
  const run = [FOOL, SECOND_FOOL, RAM].reduce(gainPowerUp, openRun())
  const loadout = loadoutOf(run, picked)

  return unslottedOf(run, loadout)
}

describe('unslottedOf', () => {
  test('keeps every copy, in the order gained, when nothing is slotted', () => {
    expect(unslottedAfter([])).toEqual([FOOL, SECOND_FOOL, RAM])
  })

  test('leaves out a slotted copy but keeps the other copy of the same power-up', () => {
    expect(unslottedAfter([1, 3])).toEqual([SECOND_FOOL])
  })
})
