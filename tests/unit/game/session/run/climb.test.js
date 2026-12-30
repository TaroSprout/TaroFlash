import { describe, test, expect } from 'vite-plus/test'
import { openSession, step } from '@/game/session/machine'
import { currentCard, payoutOf } from '@/game/session/round'
import {
  dealFrom,
  gainFortune,
  gainMoon,
  gainPowerUp,
  gainSlot,
  openRun,
  runAfter
} from '@/game/session/run'

const NOW = new Date(2026, 0, 10, 12)
const START = { type: 'start' }
const LEAVE = { type: 'leave' }

const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

function fullRun(stage = 1) {
  const with_power_up = gainPowerUp(openRun(), { key: 'the_fool', level: 2 })
  const with_moon = gainMoon(with_power_up, 'new_moon')
  const with_slot = gainSlot(with_moon)

  return { ...gainFortune(with_slot, 12), stage }
}

function playFrom(run, { inputs, gap = 0 }) {
  const cards = ['a', 'b'].map((id) => ({ id, deck_id: 'deck' }))
  const round = dealFrom(run, { cards, now: NOW })
  const target = payoutOf(round, currentCard(round)) + gap
  const opened = { session: openSession({ ...round, target }), effects: [] }

  return inputs.reduce(({ session }, input) => step(session, input), opened)
}

describe('openRun', () => {
  test('starts at stage 1 with 3 slots and nothing held', () => {
    expect(openRun()).toEqual({
      stage: 1,
      slots: 3,
      power_ups: [],
      moons: [],
      fortune: 0,
      next_id: 1
    })
  })
})

describe('runAfter', () => {
  test.each([
    [1, 2],
    [2, 3],
    [3, 4]
  ])('moves a clear at stage %i to stage %i and keeps the rest', (stage, next_stage) => {
    const run = fullRun(stage)

    expect(runAfter(run, { cleared: true })).toEqual({ ...run, stage: next_stage })
  })

  test('starts over on a miss', () => {
    expect(runAfter(fullRun(4), { cleared: false })).toEqual(openRun())
  })

  test.each([
    ['clear', true],
    ['miss', false]
  ])('leaves the run it was given unchanged on a %s', (_name, cleared) => {
    const run = fullRun()
    const before = structuredClone(run)

    runAfter(run, { cleared })

    expect(run).toEqual(before)
  })
})

describe('runAfter — a round played through the machine', () => {
  test.each([
    ['played out', [START, pass('a'), fail('b')]],
    ['stopped at the target', [START, pass('a'), LEAVE]]
  ])('climbs after a round %s and cleared', (_name, inputs) => {
    const run = fullRun()
    const { effects } = playFrom(run, { inputs })
    const recorded = effects.find(({ kind }) => kind === 'record-round')

    expect(runAfter(run, recorded)).toEqual({ ...run, stage: 2 })
  })

  test.each([
    ['played out', [START, pass('a'), fail('b')]],
    ['stopped below the target', [START, pass('a'), LEAVE]]
  ])('starts over after a round %s and missed', (_name, inputs) => {
    const run = fullRun()
    const { effects } = playFrom(run, { inputs, gap: 0.01 })
    const recorded = effects.find(({ kind }) => kind === 'record-round')

    expect(runAfter(run, recorded)).toEqual(openRun())
  })

  test('gets no effect from a round left before an answer', () => {
    const { effects } = playFrom(fullRun(), { inputs: [START, LEAVE] })

    expect(effects).toEqual([])
  })
})
