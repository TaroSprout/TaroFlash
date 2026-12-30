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
import { ANIMALS } from '@/game/session/run/animals'
import { nextDeal } from '@/game/session/run/next-deal'

const NOW = new Date(2026, 0, 10, 12)
const FIXED_RANDOM = () => 0
const START = { type: 'start' }
const LEAVE = { type: 'leave' }

const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

function fullRun(stage = 1) {
  const with_power_up = gainPowerUp(openRun(FIXED_RANDOM), { key: 'the_fool', level: 2 })
  const with_moon = gainMoon(with_power_up, 'new_moon')
  const with_slot = gainSlot(with_moon)

  return { ...gainFortune(with_slot, 12), stage }
}

function climb(run, clears) {
  const runs = [run]
  for (let i = 0; i < clears; i++) runs.push(runAfter(runs.at(-1), { cleared: true }, FIXED_RANDOM))

  return runs
}

function dealtAnimals(runs) {
  return runs.flatMap(({ dealt }) => dealt.map(({ animal }) => animal))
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
    expect(openRun(FIXED_RANDOM)).toEqual({
      stage: 1,
      slots: 3,
      power_ups: [],
      moons: [],
      fortune: 0,
      next_id: 1,
      ...nextDeal([], FIXED_RANDOM)
    })
  })

  test('deals 1 animal and leaves the other 11 in the deck', () => {
    const run = openRun()
    const animals = [...dealtAnimals([run]), ...run.animals_left]

    expect(run.dealt).toHaveLength(1)
    expect(run.animals_left).toHaveLength(11)
    expect(new Set(animals)).toEqual(new Set(ANIMALS))
  })
})

describe('runAfter', () => {
  test.each([
    [1, 2],
    [2, 3],
    [3, 4]
  ])(
    'moves a clear at stage %i to stage %i with a new deal and keeps the rest',
    (stage, next_stage) => {
      const run = fullRun(stage)

      expect(runAfter(run, { cleared: true }, FIXED_RANDOM)).toEqual({
        ...run,
        ...nextDeal(run.animals_left, FIXED_RANDOM),
        stage: next_stage
      })
    }
  )

  test('starts over on a miss, with a fresh deck', () => {
    const missed = runAfter(fullRun(4), { cleared: false }, FIXED_RANDOM)

    expect(missed).toEqual(openRun(FIXED_RANDOM))
    expect(missed.animals_left).toHaveLength(11)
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

describe('runAfter — the animal deck', () => {
  test('deals all 12 animals before any repeats', () => {
    const runs = climb(openRun(), 11)

    expect(new Set(dealtAnimals(runs))).toEqual(new Set(ANIMALS))
    expect(runs.at(-1).animals_left).toEqual([])
  })

  test('deals the 13th animal from a fresh 12', () => {
    const thirteenth = climb(openRun(), 12).at(-1)
    const animals = [...dealtAnimals([thirteenth]), ...thirteenth.animals_left]

    expect(thirteenth.animals_left).toHaveLength(11)
    expect(new Set(animals)).toEqual(new Set(ANIMALS))
  })

  test('deals one animal at stage 3 like at any other', () => {
    const [, second, third] = climb(openRun(), 2)

    expect(third.stage).toBe(3)
    expect(third.dealt).toEqual([{ kind: 'animal', animal: second.animals_left[0] }])
  })

  test('replaces a whole deal of two cards on a clear', () => {
    const dealt = ['the_hare', 'the_toad'].map((animal) => ({ kind: 'animal', animal }))
    const run = { ...openRun(), dealt, animals_left: ['the_crow', 'the_owl'] }
    const cleared = runAfter(run, { cleared: true })

    expect(cleared.dealt).toEqual([{ kind: 'animal', animal: 'the_crow' }])
    expect(cleared.animals_left).toEqual(['the_owl'])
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

    expect(runAfter(run, recorded, FIXED_RANDOM)).toEqual({
      ...run,
      ...nextDeal(run.animals_left, FIXED_RANDOM),
      stage: 2
    })
  })

  test.each([
    ['played out', [START, pass('a'), fail('b')]],
    ['stopped below the target', [START, pass('a'), LEAVE]]
  ])('starts over after a round %s and missed', (_name, inputs) => {
    const run = fullRun()
    const { effects } = playFrom(run, { inputs, gap: 0.01 })
    const recorded = effects.find(({ kind }) => kind === 'record-round')

    expect(runAfter(run, recorded, FIXED_RANDOM)).toEqual(openRun(FIXED_RANDOM))
  })

  test('gets no effect from a round left before an answer', () => {
    const { effects } = playFrom(fullRun(), { inputs: [START, LEAVE] })

    expect(effects).toEqual([])
  })
})
