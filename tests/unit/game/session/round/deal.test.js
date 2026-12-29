import { describe, test, expect } from 'vite-plus/test'
import { dealRound, payoutOf } from '@/game/session/round'
import { reviewedCard } from '@tests/helpers/reviewed-card'

const NOW = new Date(2026, 0, 10, 12)
const NEW_CARD_POINTS = 8

const newCard = (id = 'new') => ({ id, deck_id: 'deck' })

function deal(changes = {}) {
  return dealRound({ cards: [newCard()], stage: 1, moons: [], now: NOW, ...changes })
}

function cardDue(due) {
  const card = reviewedCard(NOW, { id: 'due' })

  return { ...card, review: { ...card.review, due } }
}

describe('dealRound — cards', () => {
  test('keeps the order the cards were given in', () => {
    const cards = [newCard('b'), newCard('c'), newCard('a')]

    expect(deal({ cards }).cards.map(({ card_id }) => card_id)).toEqual(['b', 'c', 'a'])
  })

  test('gives each card its id and the seven facts fixed at the deal, and nothing else', () => {
    const cards = [newCard(), reviewedCard(NOW, { id: 'seen' })]
    const facts = [
      'before_interval',
      'card_id',
      'hard',
      'hardness',
      'learning',
      'overdue',
      'recall',
      'risk'
    ]

    for (const card of deal({ cards }).cards) {
      expect(Object.keys(card).sort()).toEqual(facts)
    }
  })

  test('carries the interval and the lapse record of a reviewed card', () => {
    const card = reviewedCard(NOW, { id: 'seen', reps: 6, lapses: 6, scheduled_days: 30 })
    const [dealt] = deal({ cards: [card] }).cards

    expect(dealt).toMatchObject({ before_interval: 30, hard: true, hardness: 1, learning: false })
  })

  test('deals a never-reviewed card at even odds, learning and not overdue', () => {
    const [dealt] = deal().cards

    expect(dealt).toMatchObject({ recall: 0.5, learning: true, overdue: false })
  })

  test('marks a card due the day before the deal as overdue', () => {
    const card = cardDue(new Date(2026, 0, 9, 23, 59))

    expect(deal({ cards: [card] }).cards[0].overdue).toBe(true)
  })

  test('does not mark a card due earlier the same local day as overdue', () => {
    const card = cardDue(new Date(2026, 0, 10, 0, 1))

    expect(deal({ cards: [card] }).cards[0].overdue).toBe(false)
  })

  test('works recall out at the time it is given', () => {
    const cards = [reviewedCard(NOW, { id: 'seen' })]
    const later = new Date(2026, 1, 10, 12)
    const [today] = deal({ cards }).cards
    const [next_month] = deal({ cards, now: later }).cards

    expect(next_month.recall).toBeLessThan(today.recall)
  })

  test('starts with no history', () => {
    expect(deal().history).toEqual([])
  })

  test('starts with an empty loadout', () => {
    expect(deal().loadout).toEqual([])
  })
})

describe('dealRound — target', () => {
  test('asks a never-reviewed card for half its base points, eased at stage 1', () => {
    expect(deal().target).toBeCloseTo(0.72 * 4, 12)
  })

  test('sums every dealt card', () => {
    const cards = [newCard('a'), newCard('b'), newCard('c')]

    expect(deal({ cards }).target).toBeCloseTo(deal().target * 3, 12)
  })

  test.each([
    [1, 0.72],
    [2, 0.8064],
    [3, 0.9504],
    [4, 0.9504],
    [5, 1.064448],
    [6, 1.254528]
  ])('scales the expected points at stage %i by %f', (stage, factor) => {
    expect(deal({ stage }).target).toBeCloseTo(factor * 0.5 * NEW_CARD_POINTS, 12)
  })

  test('is the same with and without moons', () => {
    expect(deal({ moons: ['new_moon', 'crescent'] }).target).toBe(deal().target)
  })

  test('is the same with and without a foil mod', () => {
    const foil = { ...newCard(), mods: [{ key: 'foil' }] }

    expect(deal({ cards: [foil] }).target).toBe(deal().target)
  })
})

describe('dealRound — moons', () => {
  test('ignores a change to the moons made after the deal', () => {
    const moons = ['new_moon']
    const round = deal({ moons })
    const { target } = round

    moons.push('crescent')

    expect(payoutOf(round, round.cards[0])).toBe(NEW_CARD_POINTS * 2)
    expect(round.target).toBe(target)
  })
})
