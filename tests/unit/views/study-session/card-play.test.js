import { describe, test, expect } from 'vite-plus/test'
import { step } from '@/views/study-session/machine/session-machine'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { PLAY_START, playFlipped, playOf, playOn } from '@/views/study-session/machine/card-play'
import {
  DISMISS_OFFER,
  PLAY_DRAW_AGAIN,
  chooseOffered,
  intentInput,
  liveSession,
  offerRolled,
  restoredState,
  studyState
} from '@tests/fixtures/study-session'

const T0 = new Date('2026-03-01T12:00:00.000Z')

function at(ms) {
  return new Date(T0.getTime() + ms)
}

const IDLE = { phase: 'idle' }

const STILL = { from: IDLE, to: IDLE }

function sent(clock, type, now, handoffs = STILL) {
  return playOn(clock, { event: { type }, facts: [], at: now }, handoffs)
}

function armed(clock = PLAY_START, card_id = 1) {
  const from = { phase: 'flipping-in', incoming_id: card_id, side: 'front' }

  return sent(clock, 'flip-in-done', T0, { from, to: IDLE })
}

function hiddenAt(ms, clock) {
  return sent(clock, 'app-hidden', at(ms))
}

function shownAt(ms, clock) {
  return sent(clock, 'app-shown', at(ms))
}

function revealedAt(ms, clock = armed()) {
  return playFlipped(clock, { card_id: 1, to_starting_side: false }, at(ms))
}

function flippedBackAt(ms, clock) {
  return playFlipped(clock, { card_id: 1, to_starting_side: true }, at(ms))
}

describe('the active clock', () => {
  test('accrues from arming to the answer', () => {
    expect(playOf(armed(), 1, at(2500))).toMatchObject({ think_ms: 2500 })
  })

  test('pauses while the app is hidden', () => {
    const hidden = hiddenAt(1000, armed())
    const shown = shownAt(61_000, hidden)

    expect(playOf(shown, 1, at(61_500))).toMatchObject({ think_ms: 1500 })
  })

  test('starts paused for a card armed while the app is hidden', () => {
    const hidden = hiddenAt(-5000, PLAY_START)
    const clock = shownAt(30_000, armed(hidden))

    expect(playOf(clock, 1, at(30_400))).toMatchObject({ think_ms: 400 })
  })

  test('holds still for an answer read while hidden', () => {
    const hidden = hiddenAt(700, armed())

    expect(playOf(hidden, 1, at(90_000))).toMatchObject({ think_ms: 700 })
  })
})

describe('the reveal', () => {
  test('splits the active time into think and answer at the first flip away', () => {
    const clock = revealedAt(1200)

    expect(playOf(clock, 1, at(2000))).toMatchObject({ think_ms: 1200, answer_ms: 800 })
  })

  test('keeps the first reveal across later flips', () => {
    const back = flippedBackAt(1500, revealedAt(1000))
    const again = playFlipped(back, { card_id: 1, to_starting_side: false }, at(1800))

    expect(playOf(again, 1, at(2000))).toMatchObject({ think_ms: 1000, answer_ms: 1000 })
  })

  test('stores the whole active time as think and no answer time for a never-revealed card', () => {
    expect(playOf(armed(), 1, at(3000))).toMatchObject({ think_ms: 3000, answer_ms: null })
  })
})

describe('flip-backs', () => {
  test('counts each flip back to the starting side after the reveal', () => {
    const once = flippedBackAt(1500, revealedAt(1000))
    const twice = flippedBackAt(
      2500,
      playFlipped(once, { card_id: 1, to_starting_side: false }, at(2000))
    )

    expect(playOf(twice, 1, at(3000))).toMatchObject({ flip_backs: 2 })
  })

  test('ignores a flip to the starting side before any reveal', () => {
    const clock = flippedBackAt(500, armed())

    expect(playOf(clock, 1, at(1000))).toMatchObject({ flip_backs: 0, answer_ms: null })
  })

  test('ignores a flip of another card', () => {
    const clock = playFlipped(armed(), { card_id: 2, to_starting_side: false }, at(500))

    expect(playOf(clock, 1, at(1000))).toMatchObject({ answer_ms: null })
  })
})

describe('the answer', () => {
  test('never reports help', () => {
    expect(playOf(armed(), 1, at(100))).toEqual({
      think_ms: 100,
      answer_ms: null,
      flip_backs: 0,
      help_used: false
    })
  })

  test('has no play for a card the clock never armed', () => {
    expect(playOf(PLAY_START, 1, at(100))).toBeNull()
    expect(playOf(armed(), 2, at(100))).toBeNull()
  })
})

describe('playOn', () => {
  const FLINGING = { phase: 'flinging' }

  const OTHER = { type: 'retried' }

  function served(card_id) {
    return { event: OTHER, facts: [{ kind: 'card-served', card_id }], at: at(4000) }
  }

  test('starts a fresh clock for a card served with no handoff running', () => {
    const clock = playOn(armed(), served(2), STILL)

    expect(playOf(clock, 2, at(4500))).toMatchObject({ think_ms: 500, flip_backs: 0 })
  })

  test('drops the clock for a card served mid-handoff, leaving it to its flip-in', () => {
    const clock = playOn(armed(), served(2), { from: IDLE, to: FLINGING })

    expect(clock.card).toBeNull()
  })

  test('keeps the clock through other facts', () => {
    const clock = armed()

    const input = {
      event: OTHER,
      facts: [{ kind: 'spend', key: 'grit', at: { kind: 'finish' } }],
      at: at(4000)
    }

    expect(playOn(clock, input, STILL)).toBe(clock)
  })
})

describe('the clock across a Draw Again offer', () => {
  const RETURNED = { type: 'card-returned' }
  const FACE_UP = { type: 'flip-in-done' }

  function ctxAt(ms) {
    return { at: at(ms), powerups: { equipped: [], charges: { draw_again: 1 } } }
  }

  function sendAt(state, ms, event) {
    return step(state, event, ctxAt(ms)).state
  }

  function offeredAt(ms, queue = [1, 2, 3, 4, 5]) {
    const cover = studyState(liveSession({ phase: 'cover', queue }))
    const hand = sendAt(cover, 0, intentInput({ kind: 'deal' }))
    const started = sendAt(hand, 0, intentInput({ kind: 'start' }))
    const dealt = sendAt(started, 0, { type: 'deal-in-done' })
    const studying = sendAt(dealt, 0, FACE_UP)
    const played = sendAt(studying, ms, PLAY_DRAW_AGAIN)

    return sendAt(played, ms, offerRolled(queue[0]))
  }

  test('a chosen card is timed from turning face up', () => {
    const chosen = sendAt(offeredAt(1000), 2000, chooseOffered(3))
    const turning = sendAt(chosen, 2600, RETURNED)
    const settled = sendAt(turning, 2900, FACE_UP)

    expect(chosen.ui.play.card).toBeNull()
    expect(turning.ui.play.card).toBeNull()
    expect(playOf(settled.ui.play, 3, at(3400))).toMatchObject({ think_ms: 500 })
  })

  test('a dismissed offer leaves the clock running through it', () => {
    const open = offeredAt(1000)
    const dismissed = sendAt(open, 2000, DISMISS_OFFER)
    const turning = sendAt(dismissed, 2600, RETURNED)
    const settled = sendAt(turning, 2900, FACE_UP)

    expect(settled.ui.play).toBe(open.ui.play)
    expect(playOf(settled.ui.play, 1, at(3400))).toMatchObject({ think_ms: 3400 })
  })

  test('a restored card behind an open offer is timed from turning face up', () => {
    const restored = restoredState(offeredAt(0, ['1', '2', '3', '4', '5']).session, ctxAt(0))
    const dismissed = sendAt(restored, 2000, DISMISS_OFFER)
    const turning = sendAt(dismissed, 2600, RETURNED)
    const settled = sendAt(turning, 2900, FACE_UP)

    expect(restored.ui.handoff.phase).toBe('stowed')
    expect(restored.ui.play.card).toBeNull()
    expect(turning.ui.play.card).toBeNull()
    expect(playOf(settled.ui.play, '1', at(3400))).toMatchObject({ think_ms: 500 })
  })

  test('starting drops the clock armed on the round screen', () => {
    const cards = [1, 2].map((id) => ({ id, deck_id: 1, review: null }))
    const draft = { session_id: 's1', cards, sides: {}, tier: 0, moons: [] }
    const climb = { stage: 1, rounds: [] }
    const loaded = { type: 'bootstrap-loaded', attempt: 1, decks: [], climb, draft, at: T0 }
    const opened = sendAt(INITIAL, 0, { type: 'opened', deck_ids: ['1'], stored: undefined })
    const cover = sendAt(opened, 0, loaded)
    const hand = sendAt(cover, 0, intentInput({ kind: 'deal' }))
    const started = sendAt(hand, 5000, intentInput({ kind: 'start' }))

    expect(cover.ui.play.card).toMatchObject({ card_id: 1 })
    expect(started.ui.play.card).toBeNull()
  })
})
