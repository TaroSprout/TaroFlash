import { describe, test, expect } from 'vite-plus/test'
import {
  PLAY_START,
  playArmed,
  playFlipped,
  playHidden,
  playOf,
  playOn,
  playShown
} from '@/views/study-session/machine/card-play'

const T0 = new Date('2026-03-01T12:00:00.000Z')

function at(ms) {
  return new Date(T0.getTime() + ms)
}

function armed(clock = PLAY_START, card_id = 1) {
  return playArmed(clock, card_id, T0)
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
    const hidden = playHidden(armed(), at(1000))
    const shown = playShown(hidden, at(61_000))

    expect(playOf(shown, 1, at(61_500))).toMatchObject({ think_ms: 1500 })
  })

  test('starts paused for a card armed while the app is hidden', () => {
    const hidden = playHidden(PLAY_START, at(-5000))
    const clock = playShown(armed(hidden), at(30_000))

    expect(playOf(clock, 1, at(30_400))).toMatchObject({ think_ms: 400 })
  })

  test('holds still for an answer read while hidden', () => {
    const hidden = playHidden(armed(), at(700))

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
  const IDLE = { phase: 'idle' }

  const FLINGING = { phase: 'flinging' }

  function served(card_id) {
    return { facts: [{ kind: 'card-served', card_id }], at: at(4000) }
  }

  test('starts a fresh clock for a card served with no handoff running', () => {
    const clock = playOn(armed(), served(2), IDLE)

    expect(playOf(clock, 2, at(4500))).toMatchObject({ think_ms: 500, flip_backs: 0 })
  })

  test('drops the clock for a card served mid-handoff, leaving it to its flip-in', () => {
    const clock = playOn(armed(), served(2), FLINGING)

    expect(clock.card).toBeNull()
  })

  test('keeps the clock through other facts', () => {
    const clock = armed()

    expect(playOn(clock, { facts: [{ kind: 'score-moved' }], at: at(4000) }, IDLE)).toBe(clock)
  })
})
