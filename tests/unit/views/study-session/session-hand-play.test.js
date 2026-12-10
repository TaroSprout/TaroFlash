import { describe, test, expect } from 'vite-plus/test'
import { DRAW_AGAIN_OFFERS, startPowerUps } from '@shared/powerups'
import {
  canPlayHand,
  cancelOffer,
  dealOffer,
  handChargesOf,
  offeredCardsOf,
  pickOffer,
  playHand
} from '@/views/study-session/session-hand-play'
import { start, stop } from '@/views/study-session/session-record'
import { activeId, laterIds } from '@/views/study-session/session-progress'
import { emptySessionScore } from '@/views/study-session/session-powerups'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const ROLLS = [0, 0, 0]

function handRecord({
  queue = [1, 2, 3, 4, 5, 6],
  fortune = 1,
  charges = { draw_again: 1 },
  played = [],
  pending = null,
  entries = [],
  phase = 'studying'
} = {}) {
  const { record } = liveSession({ queue, entries, phase })
  const score = { ...emptySessionScore(), fortune }

  const powerups = { ...startPowerUps([], charges), played, pending }

  return { ...record, score, powerups }
}

function played(record) {
  return playHand(record, 'draw_again')
}

function dealt(record, rolls = ROLLS) {
  const card_id = activeId(record)

  return dealOffer(record, { key: 'draw_again', card_id, rolls }).record
}

function openOffered(record) {
  return dealt(played(record).record)
}

describe('playHand', () => {
  test('asks for an offer of the Draw Again offer count, spending nothing', () => {
    const before = handRecord()
    const { record, effects, facts } = played(before)

    expect(record).toBe(before)
    expect(effects).toEqual([
      { kind: 'deal-offer', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
    expect(facts).toEqual([])
  })

  test('is played at the starting Fortune', () => {
    const { effects } = played(handRecord({ fortune: 1 }))

    expect(effects).toEqual([
      { kind: 'deal-offer', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test.each([
    [[1, 2], [2]],
    [
      [1, 2, 3],
      [2, 3]
    ]
  ])('with queue %j offers every later card directly', (queue, offered) => {
    const { record, effects } = played(handRecord({ queue }))

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: offered,
      open: true
    })
  })

  test('offers the whole pool without a roll when it is exactly the offer count', () => {
    const { record, effects } = played(handRecord({ queue: [1, 2, 3, 4] }))

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3, 4],
      open: true
    })
  })

  test('asks for a roll once the pool is one bigger than the offer count', () => {
    const { effects } = played(handRecord({ queue: [1, 2, 3, 4, 5] }))

    expect(effects).toEqual([
      { kind: 'deal-offer', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('is refused on the last card', () => {
    const last = handRecord({ queue: [1, 2], entries: [studyEntry(1)] })

    expect(played(last).record).toBe(last)
    expect(played(last).effects).toEqual([])
  })

  test('is refused once every charge is played', () => {
    const spent = handRecord({ played: ['draw_again'] })

    expect(played(spent).effects).toEqual([])
  })

  test('is refused off the studying phase', () => {
    expect(played(handRecord({ phase: 'cover' })).effects).toEqual([])
  })

  test('is refused while an offer is already open', () => {
    const open = openOffered(handRecord())

    expect(played(open).record).toBe(open)
  })
})

describe('dealOffer', () => {
  test('opens an offer of distinct later cards from the rolls', () => {
    const record = openOffered(handRecord())

    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3, 4],
      open: true
    })
  })

  test('draws each roll from the cards still left', () => {
    const record = dealt(handRecord(), [0.99, 0.99, 0])

    expect(record.powerups.pending.options).toEqual([6, 5, 2])
  })

  test('spends nothing', () => {
    const before = handRecord()
    const record = dealt(before)

    expect(record.score).toEqual(before.score)
    expect(record.powerups.played).toEqual([])
  })

  test('is ignored once its card is no longer active', () => {
    const before = handRecord({ entries: [studyEntry(1)] })
    const { record } = dealOffer(before, { key: 'draw_again', card_id: 1, rolls: ROLLS })

    expect(record).toBe(before)
  })
})

describe('pickOffer', () => {
  test('swaps the picked card into the active slot and pays a charge, no Fortune', () => {
    const open = openOffered(handRecord({ fortune: 1.4 }))
    const { record, facts } = pickOffer(open, 3)

    expect(record.queue).toEqual([3, 2, 1, 4, 5, 6])
    expect(record.score.fortune).toBe(1.4)
    expect(record.powerups.played).toEqual(['draw_again'])
    expect(record.powerups.pending).toBeNull()
    expect(facts).toEqual([
      { kind: 'spend-play', key: 'draw_again', play: 0 },
      { kind: 'card-served', card_id: 3 }
    ])
  })

  test('leaves both swapped cards unserved', () => {
    const open = openOffered(handRecord())
    const { record } = pickOffer(open, 3)

    expect(activeId(record)).toBe(3)
    expect(laterIds(record)).toContain(1)
  })

  test('is refused for a card outside the offer', () => {
    const open = openOffered(handRecord())

    expect(pickOffer(open, 6).record).toBe(open)
  })

  test('is refused once an offered card has left the later pool', () => {
    const open = openOffered(handRecord())
    const shrunk = { ...open, queue: [1, 2, 3, 5, 6] }

    expect(pickOffer(shrunk, 2).record).toBe(shrunk)
  })

  test('is refused once the session has ended', () => {
    const open = openOffered(handRecord())
    const { record: ended } = stop(open)

    expect(pickOffer(ended, 3)).toEqual({ record: ended, effects: [], facts: [] })
  })

  test('records the play after the answers before it', () => {
    const answered = { kind: 'answer', answer: { card_id: 9, passed: true } }
    const before = handRecord()
    const powerups = { ...before.powerups, history: [answered] }
    const open = openOffered({ ...before, powerups })
    const { record } = pickOffer(open, 3)

    expect(record.powerups.history).toEqual([
      answered,
      { kind: 'hand-play', key: 'draw_again', card_id: 1, picked: 3 }
    ])
  })

  test('numbers a second play after the first', () => {
    const open = openOffered(handRecord({ charges: { draw_again: 2 }, played: ['draw_again'] }))
    const { facts } = pickOffer(open, 3)

    expect(facts[0]).toEqual({ kind: 'spend-play', key: 'draw_again', play: 1 })
  })
})

describe('cancelOffer', () => {
  test('closes the offer and spends nothing', () => {
    const before = handRecord()
    const { record, facts } = cancelOffer(openOffered(before))

    expect(record.powerups.pending.open).toBe(false)
    expect(record.score).toEqual(before.score)
    expect(record.powerups.played).toEqual([])
    expect(facts).toEqual([])
  })

  test('opening, cancelling and reopening an offer records nothing', () => {
    const cancelled = cancelOffer(openOffered(handRecord())).record
    const reopened = played(cancelled).record

    expect(cancelled.powerups.history).toEqual([])
    expect(reopened.powerups.history).toEqual([])
  })

  test('a replay reopens the very same cards without a new roll', () => {
    const cancelled = cancelOffer(dealt(handRecord(), [0.99, 0.5, 0])).record
    const { record, effects } = played(cancelled)

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({ ...cancelled.powerups.pending, open: true })
  })

  test('a replay rolls afresh once the active card has changed', () => {
    const cancelled = cancelOffer(openOffered(handRecord())).record
    const moved = { ...cancelled, entries: [studyEntry(1)] }
    const { record, effects } = played(moved)

    expect(record).toBe(moved)
    expect(effects).toEqual([
      { kind: 'deal-offer', key: 'draw_again', card_id: 2, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('a replay rolls afresh once an offered card has left the later pool', () => {
    const cancelled = cancelOffer(openOffered(handRecord())).record
    const shrunk = { ...cancelled, queue: [1, 2, 3, 5, 6] }
    const { effects } = played(shrunk)

    expect(effects).toEqual([
      { kind: 'deal-offer', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('changes nothing with no offer open', () => {
    const before = handRecord()

    expect(cancelOffer(before).record).toBe(before)
  })
})

describe('canPlayHand', () => {
  test('is true on a later-card hand with a charge at the starting Fortune', () => {
    expect(canPlayHand(handRecord(), 'draw_again')).toBe(true)
  })

  test.each([
    ['the last card', handRecord({ queue: [1, 2], entries: [studyEntry(1)] })],
    ['no charge left', handRecord({ played: ['draw_again'] })],
    ['an offer already open', openOffered(handRecord())],
    ['the hand stage', handRecord({ phase: 'hand' })]
  ])('is false on %s', (_, record) => {
    expect(canPlayHand(record, 'draw_again')).toBe(false)
  })
})

describe('offeredCardsOf', () => {
  test('lists each offered card with its deck, never its due date', () => {
    const session = liveSession({ queue: [1, 2, 3, 4, 5] })
    const record = openOffered(handRecord({ queue: [1, 2, 3, 4, 5] }))
    const cards = new Map(session.cards)
    cards.set(2, { id: 2, deck_id: 1, review: { due: '2026-03-02T00:00:00Z' } })

    expect(offeredCardsOf({ ...session, cards, record })).toEqual([
      { card_id: 2, deck_id: 1 },
      { card_id: 3, deck_id: 1 },
      { card_id: 4, deck_id: 1 }
    ])
  })

  test('is null with no offer open', () => {
    const session = liveSession()

    expect(offeredCardsOf({ ...session, record: handRecord() })).toBeNull()
  })
})

describe('handChargesOf', () => {
  test('counts the charges left after each play', () => {
    expect(
      handChargesOf(handRecord({ charges: { draw_again: 3 }, played: ['draw_again'] }))
    ).toEqual({ draw_again: 2 })
  })
})

describe('start', () => {
  test('keeps the power-ups already on the record', () => {
    const cover = handRecord({ phase: 'cover', charges: { draw_again: 2 }, played: ['draw_again'] })
    const charges = { draw_again: 5 }

    expect(start(cover, { equipped: [], charges }).record.powerups).toBe(cover.powerups)
  })

  test('opens fresh power-ups from the charges owned at start', () => {
    const { record } = liveSession({ phase: 'cover' })
    const charges = { draw_again: 2 }

    expect(start(record, { equipped: [], charges }).record.powerups).toEqual(
      startPowerUps([], { draw_again: 2 })
    )
  })
})
