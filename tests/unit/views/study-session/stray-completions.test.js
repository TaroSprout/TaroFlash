import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { playOf } from '@/views/study-session/machine/card-play'
import { liveSession, studyState } from '@tests/fixtures/study-session'

const T0 = new Date('2026-03-01T12:00:00Z')

const POWERUPS = { equipped: ['consolation'], charges: {} }

const COMPLETIONS = [
  'fling-landed',
  'deal-in-done',
  'flip-in-done',
  'app-hidden',
  'app-shown',
  'payout-dealt',
  'round-path-entered',
  'round-stamped',
  'round-shaken',
  'round-glided',
  'round-revealed',
  'score-swept',
  'score-banked'
]

function at(ms) {
  return new Date(T0.getTime() + ms)
}

function send(state, type, now = T0) {
  return step(state, { type }, { at: now, powerups: POWERUPS })
}

function intend(state, intent) {
  return step(state, { type: 'intent', intent }, { at: T0, powerups: POWERUPS }).state
}

function cover() {
  return studyState(liveSession({ phase: 'cover', queue: [1, 2, 3] }))
}

function studying() {
  const hand = intend(cover(), { kind: 'deal' })
  const started = intend(hand, { kind: 'start' })
  const arrivals = ['deal-in-done', 'flip-in-done', 'score-swept']

  return arrivals.reduce((state, type) => send(state, type).state, started)
}

function held() {
  const flying = intend(studying(), { kind: 'grade', grade: Rating.Again })

  return send(flying, 'fling-landed').state
}

function summary() {
  const banked = send(held(), 'score-banked').state
  const saved = step(
    banked,
    { type: 'save-settled', card_id: 1, outcome: 'saved' },
    { at: T0, powerups: POWERUPS }
  ).state
  const left = intend(saved, { kind: 'leave' })

  return send(left, 'payout-dealt').state
}

function straysExcept(...expected) {
  return COMPLETIONS.filter((type) => !expected.includes(type))
}

describe('a completion nothing is waiting for', () => {
  test('the settled states are the ones named', () => {
    expect(cover().ui.position.stage).toBe('cover')
    expect(studying().ui).toMatchObject({
      position: { stage: 'studying' },
      handoff: { phase: 'idle' },
      score: { bank: 'still', arrival: { card_id: 1, beat: 'swept' } }
    })
    expect(held().ui).toMatchObject({ handoff: { phase: 'held' }, score: { bank: 'firing' } })
    expect(summary().ui).toMatchObject({ position: { phase: 'summary' }, payout: 'rest' })
  })

  test.each([
    ['the cover', cover, straysExcept('app-hidden')],
    ['studying', studying, straysExcept('app-hidden')],
    ['a held card', held, straysExcept('app-hidden', 'score-banked')],
    ['the summary', summary, straysExcept('app-hidden')]
  ])('leaves %s as it was', (_name, stateOf, strays) => {
    const settled = stateOf()

    for (const type of strays) {
      const { state, effects } = send(settled, type)

      expect(state, type).toBe(settled)
      expect(effects, type).toEqual([])
    }
  })

  test.each([
    ['the cover', cover],
    ['studying', studying],
    ['a held card', held],
    ['the summary', summary]
  ])('a second app-hidden leaves %s as it was', (_name, stateOf) => {
    const hidden = send(stateOf(), 'app-hidden').state
    const { state, effects } = send(hidden, 'app-hidden', at(1000))

    expect(state).toBe(hidden)
    expect(effects).toEqual([])
  })

  test("a stray flip-in-done keeps the studied card's think time", () => {
    const { state } = send(studying(), 'flip-in-done', at(2000))

    expect(playOf(state.ui.play, 1, at(3000))).toMatchObject({ think_ms: 3000 })
  })
})
