import { describe, test, expect } from 'vite-plus/test'
import { gainFortune, gainMoon, gainPowerUp, gainSlot, openRun } from '@/game/session/run'

const FOOL = { key: 'the_fool', level: 1 }

describe('gainPowerUp', () => {
  test.each([1, 2, 3])('keeps a power-up at level %i', (level) => {
    const run = gainPowerUp(openRun(), { key: 'the_ram', level })

    expect(run.power_ups).toEqual([{ id: 1, key: 'the_ram', level }])
  })

  test('keeps more power-ups than there are slots', () => {
    const keys = ['the_fool', 'old_willow', 'lotus', 'the_ram']
    const run = keys.reduce((held, key) => gainPowerUp(held, { key, level: 1 }), openRun())

    expect(run.slots).toBe(3)
    expect(run.power_ups.map(({ key }) => key)).toEqual(keys)
  })

  test('gives two identical copies their own ids', () => {
    const first = gainPowerUp(openRun(), FOOL)
    const second = gainPowerUp(first, FOOL)

    expect(second.power_ups).toEqual([
      { id: 1, ...FOOL },
      { id: 2, ...FOOL }
    ])
    expect(second.next_id).toBe(3)
  })
})

describe('gainMoon', () => {
  test('keeps a duplicate moon twice', () => {
    const run = gainMoon(gainMoon(openRun(), 'crescent'), 'crescent')

    expect(run.moons).toEqual(['crescent', 'crescent'])
  })
})

describe('gainSlot', () => {
  test('adds one slot', () => {
    expect(gainSlot(openRun()).slots).toBe(4)
  })
})

describe('gainFortune', () => {
  test('adds up', () => {
    expect(gainFortune(gainFortune(openRun(), 5), 7).fortune).toBe(12)
  })
})

describe('every gain', () => {
  test.each([
    ['gainPowerUp', (run) => gainPowerUp(run, FOOL)],
    ['gainMoon', (run) => gainMoon(run, 'new_moon')],
    ['gainSlot', gainSlot],
    ['gainFortune', (run) => gainFortune(run, 5)]
  ])('%s leaves the run it was given unchanged', (_name, gain) => {
    const run = gainMoon(gainPowerUp(openRun(), FOOL), 'crescent')
    const before = structuredClone(run)

    gain(run)

    expect(run).toEqual(before)
  })
})
