import { describe, test, expect } from 'vite-plus/test'
import {
  dealFrom,
  gainFortune,
  gainMoon,
  openLiveRun,
  openRun,
  runAfter,
  stepRun
} from '@/game/session/run'
import { reviewedCard } from '@tests/helpers/reviewed-card'

const NOW = new Date(2026, 0, 10, 12)
const LATER = new Date(2026, 0, 20, 12)
const LONG_OVERDUE = { days: 1000, stability: 2 }
const CARDS = ['a', 'b'].map((id) => reviewedCard(NOW, { id, ...LONG_OVERDUE }))
const DEAL = { cards: CARDS, now: NOW }
const LATER_DEAL = { cards: CARDS, now: LATER }
const FIXED_RANDOM = () => 0

const START = { type: 'start' }
const FLIP = { type: 'flip' }
const LEAVE = { type: 'leave' }
const DEAL_AGAIN = { type: 'deal', ...LATER_DEAL }

const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

const CLEAR = [START, pass('a'), pass('b')]
const MISS = [START, fail('a'), fail('b')]
const MISS_STOPPED = [START, fail('a'), LEAVE]
const CLEAR_STOPPED = [START, pass('a'), LEAVE]

const ENDINGS = [
  ['a clear played out', CLEAR],
  ['a clear stopped', CLEAR_STOPPED],
  ['a miss played out', MISS],
  ['a miss stopped', MISS_STOPPED]
]

function heldRun() {
  const with_moon = gainMoon(openRun(FIXED_RANDOM), 'new_moon')

  return gainFortune(with_moon, 12)
}

function play(live, inputs) {
  return inputs.reduce((current, input) => stepRun(current, input, FIXED_RANDOM).live, live)
}

function playFrom(run, inputs) {
  const live = openLiveRun(run, DEAL)

  return play(live, inputs)
}

function expectNothing(live, input) {
  const next = stepRun(live, input, FIXED_RANDOM)

  expect(next.live).toBe(live)
  expect(next.effects).toEqual([])
}

describe('openLiveRun', () => {
  test("deals the run's stage target and moons, with no next run", () => {
    const run = { ...heldRun(), stage: 2 }
    const live = openLiveRun(run, DEAL)

    expect(live.run).toBe(run)
    expect(live.next_run).toBeNull()
    expect(live.session).toEqual({ phase: 'dealt', round: dealFrom(run, DEAL) })
    expect(live.session.round.moons).toEqual(['new_moon'])
  })
})

describe('stepRun — the round ends', () => {
  test.each([
    ['played out', CLEAR, 'played-out'],
    ['stopped', CLEAR_STOPPED, 'stopped']
  ])('a clear %s opens the next stage with a new animal', (_name, inputs, ending) => {
    const run = heldRun()
    const { session, next_run } = playFrom(run, inputs)

    expect(session).toMatchObject({ phase: 'ended', ending, result: { cleared: true } })
    expect(next_run).toEqual(runAfter(run, session.result, FIXED_RANDOM))
    expect(next_run.stage).toBe(run.stage + 1)
    expect(next_run.dealt).not.toEqual(run.dealt)
  })

  test.each([
    ['played out', MISS, 'played-out'],
    ['stopped', MISS_STOPPED, 'stopped']
  ])('a miss %s opens a fresh run', (_name, inputs, ending) => {
    const { session, next_run } = playFrom({ ...heldRun(), stage: 3 }, inputs)

    expect(session).toMatchObject({ phase: 'ended', ending, result: { cleared: false } })
    expect(next_run).toEqual(openRun(FIXED_RANDOM))
  })

  test.each(ENDINGS)('%s keeps the run just played, animal and Fortune included', (_, inputs) => {
    const run = heldRun()
    const before = structuredClone(run)
    const live = playFrom(run, inputs)

    expect(live.run).toBe(run)
    expect(live.run).toEqual(before)
  })

  test.each(ENDINGS)('no session input changes anything after %s', (_name, inputs) => {
    const live = playFrom(heldRun(), inputs)
    const late_inputs = [START, FLIP, LEAVE, pass('a'), { type: 'slot', loadout: [] }]

    for (const input of late_inputs) expectNothing(live, input)
  })
})

describe('stepRun — deal', () => {
  test('after a clear plays the next run on a new round', () => {
    const ended = playFrom(heldRun(), CLEAR)
    const { live, effects } = stepRun(ended, DEAL_AGAIN)

    expect(live.run).toBe(ended.next_run)
    expect(live.next_run).toBeNull()
    expect(live.session).toEqual({ phase: 'dealt', round: dealFrom(ended.next_run, LATER_DEAL) })
    expect(live.session.round.history).toEqual([])
    expect(live.session.round.moons).toEqual(['new_moon'])
    expect(effects).toEqual([])
  })

  test('after a miss starts at stage 1 with no moons', () => {
    const live = playFrom({ ...heldRun(), stage: 3 }, [...MISS, DEAL_AGAIN])

    expect(live.run.stage).toBe(1)
    expect(live.session.round.moons).toEqual([])
    expect(live.session.round).toEqual(dealFrom(openRun(FIXED_RANDOM), LATER_DEAL))
  })

  test.each([
    ['dealt', []],
    ['studying', [START]]
  ])('is ignored while %s', (phase, inputs) => {
    const live = playFrom(heldRun(), inputs)

    expect(live.session.phase).toBe(phase)
    expectNothing(live, DEAL_AGAIN)
  })

  test('two clears in a row reach stage 3 with three different animals', () => {
    const first = openLiveRun(openRun(), DEAL)
    const second = play(first, [...CLEAR, DEAL_AGAIN])
    const third = play(second, [...CLEAR, DEAL_AGAIN])
    const animals = [first, second, third].map(({ run }) => run.dealt[0].animal)

    expect(third.run.stage).toBe(3)
    expect(new Set(animals).size).toBe(3)
  })
})

describe('stepRun — leaving before an answer', () => {
  test.each([
    ['dealt', []],
    ['studying', [START]]
  ])('from %s keeps the run and sets no next one', (_name, inputs) => {
    const run = heldRun()
    const opened = playFrom(run, inputs)
    const { live, effects } = stepRun(opened, LEAVE)

    expect(live.session.phase).toBe('left')
    expect(live.run).toBe(run)
    expect(live.next_run).toBeNull()
    expect(effects).toEqual([])
  })

  test('deals the same run again, scored as of the new moment', () => {
    const run = heldRun()
    const first_round = dealFrom(run, DEAL)
    const live = playFrom(run, [START, LEAVE, DEAL_AGAIN])

    expect(live.run).toBe(run)
    expect(live.session.phase).toBe('dealt')
    expect(live.session.round).toEqual(dealFrom(run, LATER_DEAL))
    expect(live.session.round).not.toEqual(first_round)
  })
})

describe('stepRun — the live run it is given', () => {
  test.each([
    ['an answer that ends the round', [START, pass('a')], pass('b')],
    ['leaving', [START], LEAVE],
    ['a deal', CLEAR, DEAL_AGAIN]
  ])('is left unchanged by %s', (_name, inputs, input) => {
    const live = playFrom(heldRun(), inputs)
    const before = structuredClone(live)

    stepRun(live, input, FIXED_RANDOM)

    expect(live).toEqual(before)
  })
})
