import { describe, test, expect } from 'vite-plus/test'
import { openSession, step } from '@/game/session/machine'
import { currentCard, dealRound, payoutOf, standingOf } from '@/game/session/round'

const NOW = new Date(2026, 0, 10, 12)
const START = { type: 'start' }
const FLIP = { type: 'flip' }
const LEAVE = { type: 'leave' }
const FOOL = { key: 'the_fool', level: 1 }
const RAM = { key: 'the_ram', level: 2 }
const UNSEEN = { side: 'prompt', revealed: false }

const slot = (...loadout) => ({ type: 'slot', loadout })
const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

const PLAYED_OUT = [START, pass('a'), fail('b'), fail('c')]
const STOPPED = [START, pass('a'), LEAVE]

function deal(ids = ['a', 'b', 'c']) {
  const cards = ids.map((id) => ({ id, deck_id: 'deck' }))

  return dealRound({ cards, stage: 1, moons: ['new_moon', 'crescent'], now: NOW })
}

function dealWithTarget(gap) {
  const round = deal()
  const target = payoutOf(round, currentCard(round)) + gap

  return { ...round, target }
}

function play(inputs, round = deal()) {
  const opened = { session: openSession(round), effects: [] }

  return inputs.reduce(({ session }, input) => step(session, input), opened)
}

function expectNothing(session, input) {
  const next = step(session, input)

  expect(next.session).toBe(session)
  expect(next.effects).toEqual([])
}

describe('slot', () => {
  test('sets the loadout before the start and stays dealt', () => {
    const { session, effects } = play([slot(FOOL, RAM)])

    expect(session.phase).toBe('dealt')
    expect(session.round.loadout).toEqual([FOOL, RAM])
    expect(effects).toEqual([])
  })

  test('keeps the last loadout when slotted twice', () => {
    const { session, effects } = play([slot(FOOL), slot(RAM)])

    expect(session.round.loadout).toEqual([RAM])
    expect(effects).toEqual([])
  })

  test('clears the loadout with an empty list', () => {
    const { session, effects } = play([slot(FOOL), slot()])

    expect(session.round.loadout).toEqual([])
    expect(effects).toEqual([])
  })

  test('works on an empty round, even after a start that did nothing', () => {
    const { session, effects } = play([START, slot(FOOL)], deal([]))

    expect(session.phase).toBe('dealt')
    expect(session.round.loadout).toEqual([FOOL])
    expect(effects).toEqual([])
  })

  test.each([
    ['studying', [slot(FOOL), START]],
    ['played out', [slot(FOOL), ...PLAYED_OUT]],
    ['stopped', [slot(FOOL), ...STOPPED]],
    ['left', [slot(FOOL), LEAVE]]
  ])('changes nothing once %s', (_name, inputs) => {
    const { session } = play(inputs)

    expectNothing(session, slot(RAM))
    expect(session.round.loadout).toEqual([FOOL])
  })

  test.each([
    ['played out', PLAYED_OUT],
    ['stopped', STOPPED]
  ])('counts towards the score recorded for a round %s', (_ending, inputs) => {
    const plain = deal()
    const { session, effects } = play([slot(FOOL), ...inputs], plain)
    const score = payoutOf(plain, currentCard(plain)) * 1.5

    expect(session.result.score).toBeCloseTo(score, 12)
    expect(effects.at(-1)).toEqual({ kind: 'record-round', ...session.result })
  })
})

describe('start', () => {
  test('puts the first card up on its prompt side, not revealed', () => {
    const { session, effects } = play([START])

    expect(session.phase).toBe('studying')
    expect(currentCard(session.round).card_id).toBe('a')
    expect(session.face).toEqual(UNSEEN)
    expect(effects).toEqual([])
  })

  test('changes nothing the second time', () => {
    expectNothing(play([START, FLIP]).session, START)
  })

  test('changes nothing on an empty round, which can still be left', () => {
    const session = openSession(deal([]))

    expectNothing(session, START)
    expect(step(session, LEAVE).session.phase).toBe('left')
  })
})

describe('flip', () => {
  test('changes nothing before the start', () => {
    expectNothing(openSession(deal()), FLIP)
  })

  test('shows the answer side and saves nothing', () => {
    const { session, effects } = play([START, FLIP])

    expect(session.face).toEqual({ side: 'answer', revealed: true })
    expect(effects).toEqual([])
  })

  test('shows the prompt side again and stays revealed', () => {
    const { session, effects } = play([START, FLIP, FLIP])

    expect(session.face).toEqual({ side: 'prompt', revealed: true })
    expect(effects).toEqual([])
  })
})

describe('answer', () => {
  test('changes nothing before the start', () => {
    expectNothing(openSession(deal()), pass('a'))
  })

  test.each([
    ['pass', 'an unflipped', [START], pass('a')],
    ['fail', 'an unflipped', [START], fail('a')],
    ['pass', 'a flipped', [START, FLIP], pass('a')],
    ['fail', 'a flipped', [START, FLIP], fail('a')]
  ])('saves one %s for %s card and puts the next one up', (_result, _face, before, input) => {
    const { session, effects } = play([...before, input])

    expect(effects).toEqual([{ kind: 'save-review', card_id: 'a', passed: input.passed }])
    expect(session.phase).toBe('studying')
    expect(currentCard(session.round).card_id).toBe('b')
    expect(session.face).toEqual(UNSEEN)
  })

  test.each([
    ['a later card', 'c'],
    ['an answered card', 'a'],
    ['an unknown card', 'z']
  ])('changes nothing for %s', (_name, card_id) => {
    expectNothing(play([START, pass('a'), FLIP]).session, pass(card_id))
  })

  test('keeps studying when the target is passed with cards left', () => {
    const { session, effects } = play([START, pass('a')], dealWithTarget(-0.01))

    expect(standingOf(session.round).reached).toBe(true)
    expect(session.phase).toBe('studying')
    expect(effects).toEqual([{ kind: 'save-review', card_id: 'a', passed: true }])
  })

  test('ends the round as played out on the last card, saving the review first', () => {
    const { session, effects } = play(PLAYED_OUT)

    expect(session).toMatchObject({ phase: 'ended', ending: 'played-out' })
    expect(effects).toEqual([
      { kind: 'save-review', card_id: 'c', passed: false },
      { kind: 'record-round', ...session.result }
    ])
  })
})

describe('leave', () => {
  test.each([
    ['before the start', []],
    ['before any answer', [START]],
    ['after a flip with no answer', [START, FLIP]]
  ])('records nothing %s', (_name, inputs) => {
    const { session, effects } = play([...inputs, LEAVE])

    expect(session.phase).toBe('left')
    expect(effects).toEqual([])
  })

  test.each([
    ['a pass', pass('a')],
    ['a fail', fail('a')]
  ])('ends the round as stopped after %s, recording the round alone', (_name, input) => {
    const { session, effects } = play([START, input, LEAVE])

    expect(session).toMatchObject({ phase: 'ended', ending: 'stopped' })
    expect(effects).toEqual([{ kind: 'record-round', ...session.result }])
  })
})

describe.each([
  ['played out', PLAYED_OUT],
  ['stopped', STOPPED]
])('a round %s', (_ending, inputs) => {
  test.each([
    ['above the target', -0.01, true],
    ['at the target', 0, true],
    ['below the target', 0.01, false]
  ])('reports whether a score %s cleared it', (_name, gap, cleared) => {
    const round = dealWithTarget(gap)
    const { session, effects } = play(inputs, round)
    const score = payoutOf(round, currentCard(round))
    const result = { target: round.target, score, cleared }

    expect(session.result).toEqual(result)
    expect(effects.at(-1)).toEqual({ kind: 'record-round', ...result })
  })
})

describe.each([
  ['played out', PLAYED_OUT],
  ['stopped', STOPPED],
  ['left', [START, LEAVE]]
])('once %s', (_name, inputs) => {
  test.each([
    ['slot', slot(RAM)],
    ['start', START],
    ['flip', FLIP],
    ['answer', pass('b')],
    ['leave', LEAVE]
  ])('%s changes nothing', (_input, input) => {
    expectNothing(play(inputs).session, input)
  })
})

describe('step', () => {
  test.each([
    ['slot', [slot(FOOL)], slot(RAM)],
    ['start', [], START],
    ['flip', [START], FLIP],
    ['answer', [START], pass('a')],
    ['leave', [START, pass('a')], LEAVE]
  ])('leaves the session it was given unchanged on %s', (_name, inputs, input) => {
    const { session } = play(inputs)
    const before = structuredClone(session)

    step(session, input)

    expect(session).toEqual(before)
  })
})
