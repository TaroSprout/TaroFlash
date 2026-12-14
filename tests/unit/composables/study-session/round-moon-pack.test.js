import { describe, test, expect } from 'vite-plus/test'
import { AWARDABLE_MOONS } from '@shared/moons'
import { MOON_PACK_SIZE, roundMoonPack } from '@/composables/study-session/round-moon-pack'
import { testRound } from '@tests/fixtures/study-session'

const REACHED = { points: 5, fortune: 1 }

const MISSED = { points: 0, fortune: 1 }

const PLAYED_OUT = { played_out: true }

const STOPPED = { played_out: false }

const SWEPT = [{ card_id: 1, passed: true }]

const KEYS = AWARDABLE_MOONS.map(({ key }) => key)

const BOSS = testRound({ score: REACHED, boss: true })

const SESSIONS = 2000

const MANY_OFFERS = Array.from({ length: SESSIONS }, (_, i) =>
  roundMoonPack(`s-${i}`, BOSS, PLAYED_OUT)
).flat()

describe('roundMoonPack', () => {
  test.each([
    ['reached its target', { score: REACHED }, PLAYED_OUT],
    ['stopped early past its target', { score: REACHED }, STOPPED],
    ['swept clean below its target', { score: MISSED, answers: SWEPT }, PLAYED_OUT],
    ['had no target', { score: MISSED, target: 0 }, PLAYED_OUT]
  ])('offers three different awardable moons for a boss that %s', (_, round, ending) => {
    const pack = roundMoonPack('s1', testRound({ ...round, boss: true }), ending)

    expect(pack).toHaveLength(MOON_PACK_SIZE)
    expect(new Set(pack).size).toBe(3)
    expect(KEYS).toEqual(expect.arrayContaining(pack))
  })

  test.each([
    ['a cleared ordinary round', { score: REACHED }, PLAYED_OUT],
    ['a failed boss', { score: MISSED, boss: true }, PLAYED_OUT],
    ['a boss stopped short', { score: MISSED, boss: true, answers: SWEPT }, STOPPED]
  ])('offers nothing for %s', (_, round, ending) => {
    expect(roundMoonPack('s1', testRound(round), ending)).toEqual([])
  })

  test('offers the same moons in the same order for the same session', () => {
    const again = roundMoonPack('s1', { ...BOSS }, PLAYED_OUT)

    expect(roundMoonPack('s1', BOSS, PLAYED_OUT)).toEqual(again)
  })

  test('never offers Blue Moon over many sessions', () => {
    expect(MANY_OFFERS).not.toContain('blue_moon')
  })

  test.each(KEYS)('offers %s in about three packs out of five', (key) => {
    const share = MANY_OFFERS.filter((offer) => offer === key).length / SESSIONS

    expect(share).toBeGreaterThan(0.55)
    expect(share).toBeLessThan(0.65)
  })
})
