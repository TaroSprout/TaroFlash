import { describe, test, expect } from 'vite-plus/test'
import {
  answerCard,
  currentCard,
  dealRound,
  payoutOf,
  slotPowerUps,
  standingOf
} from '@/game/session/round'

const NOW = new Date(2026, 0, 10, 12)
const MOONS = ['new_moon', 'crescent']
const FOOL = { key: 'the_fool', level: 2 }
const RAM = { key: 'the_ram', level: 1 }

function deal() {
  const cards = ['a', 'b', 'c'].map((id) => ({ id, deck_id: 'deck' }))

  return dealRound({ cards, stage: 1, moons: MOONS, now: NOW })
}

function answerAll(round, answers) {
  return answers.reduce(answerCard, round)
}

const pass = (card_id) => ({ card_id, passed: true })
const fail = (card_id) => ({ card_id, passed: false })

describe('currentCard', () => {
  test('is the first dealt card before any answer', () => {
    expect(currentCard(deal()).card_id).toBe('a')
  })

  test('moves to the next card after a pass or a fail', () => {
    const passed = answerCard(deal(), pass('a'))
    const failed = answerCard(passed, fail('b'))

    expect(currentCard(passed).card_id).toBe('b')
    expect(currentCard(failed).card_id).toBe('c')
  })

  test('is undefined once every card is answered', () => {
    const round = answerAll(deal(), [pass('a'), fail('b'), pass('c')])

    expect(currentCard(round)).toBeUndefined()
  })
})

describe('answerCard', () => {
  test('records the answer without changing the round it was given', () => {
    const before = deal()
    const after = answerCard(before, pass('a'))

    expect(after.history).toEqual([{ kind: 'answer', card_id: 'a', passed: true }])
    expect(before).toEqual(deal())
  })

  test.each([
    ['a later card', 'c'],
    ['an answered card', 'a'],
    ['an unknown card', 'z']
  ])('returns the same round for %s', (_name, card_id) => {
    const round = answerCard(deal(), pass('a'))

    expect(answerCard(round, pass(card_id))).toBe(round)
  })

  test('returns the same round once every card is answered', () => {
    const round = answerAll(deal(), [pass('a'), pass('b'), pass('c')])

    expect(answerCard(round, pass('c'))).toBe(round)
  })
})

describe('slotPowerUps', () => {
  test('leaves the target and the round it was given unchanged', () => {
    const before = deal()
    const after = slotPowerUps(before, [FOOL])

    expect(after.loadout).toEqual([FOOL])
    expect(after.target).toBe(before.target)
    expect(before).toEqual(deal())
  })

  test('replaces the loadout rather than adding to it', () => {
    const round = slotPowerUps(deal(), [FOOL])

    expect(slotPowerUps(round, [RAM]).loadout).toEqual([RAM])
  })

  test('ignores a later change to the list or its entries', () => {
    const entry = { ...FOOL }
    const loadout = [entry]
    const round = slotPowerUps(deal(), loadout)

    entry.level = 3
    loadout.push(RAM)

    expect(round.loadout).toEqual([FOOL])
  })
})

describe('standingOf', () => {
  test('starts at zero against the dealt target', () => {
    const round = deal()

    expect(standingOf(round)).toEqual({ score: 0, target: round.target, reached: false })
  })

  test('banks exactly the payout read before the pass', () => {
    const round = deal()
    const shown = payoutOf(round, currentCard(round))

    expect(standingOf(answerCard(round, pass('a'))).score).toBe(shown)
  })

  test('banks nothing on a fail, even with matching moons', () => {
    const round = deal()

    expect(payoutOf(round, currentCard(round))).toBeGreaterThan(0)
    expect(standingOf(answerCard(round, fail('a'))).score).toBe(0)
  })

  test('banks exactly the payout read before the pass with a matching power-up', () => {
    const plain = deal()
    const round = slotPowerUps(plain, [FOOL])
    const shown = payoutOf(round, currentCard(round))

    expect(shown).toBe(payoutOf(plain, currentCard(plain)) * 2)
    expect(standingOf(answerCard(round, pass('a'))).score).toBe(shown)
  })

  test('banks nothing on a fail with a matching power-up', () => {
    const round = slotPowerUps(deal(), [FOOL])

    expect(standingOf(answerCard(round, fail('a'))).score).toBe(0)
  })

  test('adds up the passes and skips the fails', () => {
    const round = deal()
    const [first, , third] = round.cards
    const answered = answerAll(round, [pass('a'), fail('b'), pass('c')])

    expect(standingOf(answered).score).toBe(payoutOf(round, first) + payoutOf(round, third))
  })

  test.each([
    ['just under the target', 0.01, false],
    ['at the target', 0, true],
    ['above the target', -0.01, true]
  ])('reports whether a score %s reaches it', (_name, gap, reached) => {
    const round = answerCard(deal(), pass('a'))
    const target = standingOf(round).score + gap

    expect(standingOf({ ...round, target }).reached).toBe(reached)
  })

  test('is the same when the history is replayed on a fresh deal', () => {
    const played = answerAll(deal(), [pass('a'), fail('b'), pass('c')])
    const replayed = answerAll(deal(), played.history)

    expect(standingOf(replayed)).toEqual(standingOf(played))
  })

  test('is the same when the history is replayed with the same loadout', () => {
    const loadout = [FOOL, RAM]
    const answers = [pass('a'), fail('b'), pass('c')]
    const played = answerAll(slotPowerUps(deal(), loadout), answers)
    const replayed = answerAll(slotPowerUps(deal(), loadout), played.history)

    expect(standingOf(replayed)).toEqual(standingOf(played))
  })
})
