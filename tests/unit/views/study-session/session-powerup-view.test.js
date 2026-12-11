import { describe, test, expect } from 'vite-plus/test'
import { startPowerUps } from '@shared/powerups'
import {
  chargesLeftOf,
  pendingChoiceViewOf,
  playableOf
} from '@/views/study-session/machine/session-powerup-view'
import { playPowerUp } from '@/composables/study-session/session-powerups'
import { activeId } from '@/composables/study-session/session-progress'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

function handRecord({
  queue = [1, 2, 3, 4, 5, 6],
  charges = { draw_again: 1 },
  played = [],
  entries = [],
  phase = 'studying'
} = {}) {
  const { record } = liveSession({ queue, entries, phase })
  const powerups = { ...startPowerUps([], charges), played }

  return { ...record, round: { ...record.round, powerups } }
}

function openOffered(record) {
  const played = playPowerUp(record, { kind: 'play', key: 'draw_again' }).record
  const rolled = { kind: 'rolled', key: 'draw_again', card_id: activeId(played), rolls: [0, 0, 0] }

  return playPowerUp(played, rolled).record
}

describe('playableOf', () => {
  test('is true on a later-card hand with a charge at the starting Fortune', () => {
    expect(playableOf(handRecord())).toEqual({ draw_again: true })
  })

  test.each([
    ['the last card', handRecord({ queue: [1, 2], entries: [studyEntry(1)] })],
    ['no charge left', handRecord({ played: [{ key: 'draw_again', card_id: 9, picked: 8 }] })],
    ['an offer already open', openOffered(handRecord())],
    ['the hand stage', handRecord({ phase: 'hand' })]
  ])('is false on %s', (_, record) => {
    expect(playableOf(record)).toEqual({ draw_again: false })
  })
})

describe('pendingChoiceViewOf', () => {
  test('lists each offered card with its deck, never its due date', () => {
    const session = liveSession({ queue: [1, 2, 3, 4, 5] })
    const record = openOffered(handRecord({ queue: [1, 2, 3, 4, 5] }))
    const cards = new Map(session.cards)
    cards.set(2, { id: 2, deck_id: 1, review: { due: '2026-03-02T00:00:00Z' } })

    expect(pendingChoiceViewOf({ ...session, cards, record })).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      cards: [
        { card_id: 2, deck_id: 1 },
        { card_id: 3, deck_id: 1 },
        { card_id: 4, deck_id: 1 }
      ]
    })
  })

  test('is null with no offer open', () => {
    const session = liveSession()

    expect(pendingChoiceViewOf({ ...session, record: handRecord() })).toBeNull()
  })
})

describe('chargesLeftOf', () => {
  test('counts the charges left after each play', () => {
    expect(
      chargesLeftOf(
        handRecord({
          charges: { draw_again: 3 },
          played: [{ key: 'draw_again', card_id: 9, picked: 8 }]
        })
      )
    ).toEqual({ draw_again: 2 })
  })
})
