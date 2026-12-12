import { describe, test, expect } from 'vite-plus/test'
import { startScore } from '@shared/round'
import { step } from '@/views/study-session/machine/session-machine'
import {
  isReturnInput,
  returnAfter,
  returnOn,
  returnOf
} from '@/views/study-session/machine/round-return'
import { viewOf } from '@/views/study-session/machine/session-view'
import { bankingScore, liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const CLIMB = { stage: 2, rounds: [{ stage: 1, score: 3, target: 2 }] }

const NEXT_CLIMB = { stage: 3, rounds: [...CLIMB.rounds, { stage: 2, score: 1, target: 1 }] }

const RESET_CLIMB = { stage: 1, rounds: [] }

const ROUND_PAGE = { phase: 'study', stage: 'loading', overlay: null }

const GLIDE = { kind: 'play-round-path', play: 'glide' }

const SHAKE = { kind: 'play-round-path', play: 'shake' }

function summary(score = bankingScore()) {
  return liveSession({ phase: 'summary', entries: [studyEntry(1)], score, climb: CLIMB })
}

function send(state, event) {
  return step(state, event, CTX)
}

function cashedOut(score) {
  const paid = studyState(summary(score))

  return send(paid, { type: 'intent', intent: { kind: 'cash-out' } })
}

function loaded(state, climb = NEXT_CLIMB) {
  const draft = { session_id: 'next', cards: [{ id: 9, deck_id: 1 }], sides: {}, tier: 0 }

  return send(state, {
    type: 'bootstrap-loaded',
    attempt: state.session.attempt,
    decks: [],
    climb,
    draft,
    at: NOW
  })
}

function report(state, type) {
  return send(state, { type })
}

function beatOf(state) {
  return state.ui.round_return?.beat ?? null
}

describe('isReturnInput', () => {
  test.each([
    'round-path-entered',
    'round-stamped',
    'round-shaken',
    'round-glided',
    'round-revealed'
  ])('accepts %s', (type) => {
    expect(isReturnInput({ type })).toBe(true)
  })

  test('rejects other inputs', () => {
    expect(isReturnInput({ type: 'payout-dealt' })).toBe(false)
  })
})

describe('returnOf', () => {
  test('captures the pre-finish climb and the finished round from the summary', () => {
    expect(returnOf(summary())).toEqual({
      climb: CLIMB,
      finished: { stage: 2, target: 1, score: 1, cleared: true },
      beat: 'arriving'
    })
  })

  test('marks a round short of its target as missed', () => {
    expect(returnOf(summary(startScore())).finished.cleared).toBe(false)
  })

  test('has nothing to return outside the summary', () => {
    expect(returnOf(liveSession({ phase: 'studying' }))).toBeNull()
  })
})

describe('returnOn', () => {
  const RETURNING = { ...returnOf(summary()), beat: 'stamped' }

  test('drops the return once the session is released', () => {
    const { state } = returnOn(RETURNING, { session: { status: 'released' } }, ROUND_PAGE)

    expect(state).toBeNull()
  })

  test('drops the return once the position leaves the round page', () => {
    const studying = { phase: 'study', stage: 'studying', overlay: null }

    expect(returnOn(RETURNING, { session: summary() }, studying).state).toBeNull()
  })

  test('glides on once the next round is live', () => {
    const live = liveSession({ phase: 'cover', climb: NEXT_CLIMB })

    expect(returnOn(RETURNING, { session: live }, ROUND_PAGE)).toEqual({
      state: { ...RETURNING, beat: 'gliding' },
      effects: [GLIDE]
    })
  })
})

describe('returnAfter', () => {
  test('ignores an input that does not match the beat', () => {
    const returning = returnOf(summary())

    expect(returnAfter(returning, { type: 'round-glided' }, summary()).state).toBe(returning)
  })

  test('ignores every input outside a return', () => {
    expect(returnAfter(null, { type: 'round-path-entered' }, summary()).state).toBeNull()
  })
})

describe('the return from a cleared round', () => {
  test('cash out starts the return, arriving on the pre-finish run', () => {
    const { state } = cashedOut()

    expect(state.ui.round_return).toMatchObject({ climb: CLIMB, beat: 'arriving' })
    expect(state.ui.position).toEqual(ROUND_PAGE)
  })

  test('the next round loading under the arrival keeps it arriving', () => {
    const { state } = loaded(cashedOut().state)

    expect(beatOf(state)).toBe('arriving')
    expect(state.session.climb).toBe(NEXT_CLIMB)
  })

  test('the path entering stamps the finished round', () => {
    const { state } = report(cashedOut().state, 'round-path-entered')

    expect(beatOf(state)).toBe('stamping')
  })

  test('a stamp before the next round loads waits, then glides once it does', () => {
    const entered = report(cashedOut().state, 'round-path-entered').state
    const stamped = report(entered, 'round-stamped').state

    expect(beatOf(stamped)).toBe('stamped')

    const { state, effects } = loaded(stamped)

    expect(beatOf(state)).toBe('gliding')
    expect(effects).toContainEqual(GLIDE)
  })

  test('a stamp after the next round loads glides at once', () => {
    const live = loaded(cashedOut().state).state
    const entered = report(live, 'round-path-entered').state

    const { state, effects } = report(entered, 'round-stamped')

    expect(beatOf(state)).toBe('gliding')
    expect(effects).toEqual([GLIDE])
  })

  test('the glide reveals the next round, and the flip ends the return', () => {
    const live = loaded(cashedOut().state).state
    const entered = report(live, 'round-path-entered').state
    const gliding = report(entered, 'round-stamped').state
    const revealing = report(gliding, 'round-glided').state

    expect(beatOf(revealing)).toBe('revealing')
    expect(report(revealing, 'round-revealed').state.ui.round_return).toBeNull()
  })
  test('a next round that adds no round to the run ends the return after the stamp', () => {
    const live = loaded(cashedOut().state, CLIMB).state
    const entered = report(live, 'round-path-entered').state

    const { state, effects } = report(entered, 'round-stamped')

    expect(state.ui.round_return).toBeNull()
    expect(effects).not.toContainEqual(GLIDE)
  })
})

describe('the return from a missed round', () => {
  test('the path entering shakes the round instead of stamping it', () => {
    const { state, effects } = report(cashedOut(startScore()).state, 'round-path-entered')

    expect(beatOf(state)).toBe('shaking')
    expect(effects).toEqual([SHAKE])
  })

  test('the shake ends the return once the reset run is live', () => {
    const live = loaded(cashedOut(startScore()).state, RESET_CLIMB).state
    const shaking = report(live, 'round-path-entered').state

    const { state } = report(shaking, 'round-shaken')

    expect(state.ui.round_return).toBeNull()
    expect(state.session.climb).toBe(RESET_CLIMB)
  })

  test('a shake before the reset run loads waits for it', () => {
    const shaking = report(cashedOut(startScore()).state, 'round-path-entered').state
    const shaken = report(shaking, 'round-shaken').state

    expect(beatOf(shaken)).toBe('shaken')
    expect(loaded(shaken, RESET_CLIMB).state.ui.round_return).toBeNull()
  })
})

describe('dealing during a return', () => {
  function stampedLive() {
    const live = loaded(cashedOut().state).state

    return report(live, 'round-path-entered').state
  }

  test('blocks the deal until the return ends', () => {
    const returning = stampedLive()

    expect(viewOf(returning).can_deal).toBe(false)
    expect(send(returning, { type: 'intent', intent: { kind: 'deal' } }).state).toBe(returning)
  })

  test('allows the deal once the return ends', () => {
    const gliding = report(stampedLive(), 'round-stamped').state
    const revealing = report(gliding, 'round-glided').state
    const done = report(revealing, 'round-revealed').state

    expect(viewOf(done).can_deal).toBe(true)
    expect(send(done, { type: 'intent', intent: { kind: 'deal' } }).state.ui.position).toEqual({
      phase: 'study',
      stage: 'hand',
      overlay: null
    })
  })

  test('closing the modal mid-return drops it', () => {
    const returning = stampedLive()

    const { state } = send(returning, { type: 'intent', intent: { kind: 'dismiss' } })

    expect(state.session.status).toBe('released')
    expect(state.ui.round_return).toBeNull()
  })
})
