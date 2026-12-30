import { describe, test, expect } from 'vite-plus/test'
import { openSession, step } from '@/game/session/machine'
import { currentCard, dealRound, firingsOn, payoutOf } from '@/game/session/round'
import { dealFrom, gainMoon, gainPowerUp, loadoutOf, openRun, runAfter } from '@/game/session/run'

const NOW = new Date(2026, 0, 10, 12)
const CARDS = ['a', 'b'].map((id) => ({ id, deck_id: 'deck' }))
const NEW_CARD_POINTS = 8
const FOOL = { key: 'the_fool', level: 1 }

function deal(run) {
  return dealFrom(run, { cards: CARDS, now: NOW })
}

function firstPayout(run) {
  const round = deal(run)

  return payoutOf(round, currentCard(round))
}

describe('dealFrom', () => {
  test.each([1, 2, 3])('sets the target for stage %i', (stage) => {
    const dealt = dealRound({ cards: CARDS, stage, moons: [], now: NOW })

    expect(deal({ ...openRun(), stage }).target).toBe(dealt.target)
  })

  test("pays out with the run's moons, counting two of the same twice", () => {
    const one_moon = gainMoon(openRun(), 'new_moon')
    const two_moons = gainMoon(one_moon, 'new_moon')
    const raise = firstPayout(one_moon) - NEW_CARD_POINTS

    expect(firstPayout(openRun())).toBe(NEW_CARD_POINTS)
    expect(raise).toBeGreaterThan(0)
    expect(firstPayout(two_moons)).toBe(NEW_CARD_POINTS + raise * 2)
  })

  test.each([
    ['a moon', (run) => gainMoon(run, 'crescent')],
    ['a power-up', (run) => gainPowerUp(run, FOOL)],
    ['a stage', (run) => runAfter(run, { cleared: true })]
  ])('leaves the dealt round as it was when the run gains %s', (_name, gain) => {
    const run = gainMoon(openRun(), 'new_moon')
    const round = deal(run)
    const before = structuredClone(round)

    gain(run)

    expect(round).toEqual(before)
  })

  test('fires both Fools slotted from the run', () => {
    const run = [FOOL, FOOL].reduce(gainPowerUp, openRun())
    const loadout = loadoutOf(run, [1, 2])
    const { session } = step(openSession(deal(run)), { type: 'slot', loadout })
    const firings = firingsOn(session.round, currentCard(session.round))

    expect(firings).toEqual([
      { slot: 0, percent: 50 },
      { slot: 1, percent: 50 }
    ])
  })
})
