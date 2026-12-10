import { describe, test, expect } from 'vite-plus/test'
import {
  addFortune,
  answer,
  canPlay,
  chargesLeft,
  DRAW_AGAIN_OFFERS,
  finish,
  pendingOf,
  play,
  startPowerUps
} from '@shared/powerups'
import { sessionScore } from '@shared/rewards'

const PLAIN = { difficulty_factor: 1, is_new: false, before_interval: 0, target_retention: 0.9 }
const NEW = { is_new: true }
const LONG_HELD = { before_interval: 30 }
const ROLLS = [0, 0, 0]

function scored(card_id, passed = true, facts = {}) {
  return { ...PLAIN, card_id, passed, weight: 1, ...facts }
}

function answered(answers, equipped = []) {
  return answers.reduce(
    ({ state, payouts }, next) => {
      const outcome = answer(state, next)

      return { state: outcome.state, payouts: [...payouts, outcome.firings] }
    },
    { state: startPowerUps(equipped, {}), payouts: [] }
  )
}

function folded(payouts) {
  const deltas = payouts.flat().map(({ fortune }) => fortune)

  return deltas.reduce(addFortune, sessionScore.base_fortune)
}

function run(count, target_retention = 0.9) {
  return Array.from({ length: count }, (_, i) => scored(i + 1, true, { target_retention }))
}

function ctxOf(queue = [1, 2, 3, 4, 5, 6]) {
  const [card_id = null, ...pool] = queue

  return { card_id, pool }
}

function handState({ charges = { draw_again: 1 }, played = [], pending = null } = {}) {
  return { ...startPowerUps([], charges), played, pending }
}

const PLAY = { kind: 'play', key: 'draw_again' }

function rolled(ctx, rolls = ROLLS) {
  return { kind: 'rolled', key: 'draw_again', card_id: ctx.card_id, rolls }
}

function dealt(state, ctx = ctxOf(), rolls = ROLLS) {
  return play(state, rolled(ctx, rolls), ctx).state
}

function opened(state, ctx = ctxOf()) {
  return dealt(play(state, PLAY, ctx).state, ctx)
}

function dismissed(state, ctx = ctxOf()) {
  return play(state, { kind: 'dismiss' }, ctx).state
}

describe('startPowerUps', () => {
  test('starts with the equipped keys, the owned charges and nothing played', () => {
    expect(startPowerUps(['hot_hand'], { draw_again: 2 })).toEqual({
      equipped: ['hot_hand'],
      charges: { draw_again: 2 },
      played: [],
      firings: [],
      history: [],
      pending: null
    })
  })
})

describe('answer', () => {
  test('an empty loadout fires nothing and records the answer', () => {
    const pass = scored(1, true, NEW)
    const { state, payouts } = answered([pass])

    expect(payouts).toEqual([[]])
    expect(state.history).toEqual([{ kind: 'answer', answer: pass }])
  })

  test('a slotted power-up whose condition a pass meets pays its tenth', () => {
    const { state, payouts } = answered([scored(1, true, NEW)], ['beginners_luck'])

    expect(payouts).toEqual([[{ key: 'beginners_luck', fortune: 0.1, points: 0 }]])
    expect(state.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('a pass that misses the condition fires nothing', () => {
    expect(answered([scored(1)], ['beginners_luck']).state.firings).toEqual([])
  })

  test('a failed long-held card fires nothing', () => {
    expect(answered([scored(1, false, LONG_HELD)], ['steady_hand']).state.firings).toEqual([])
  })

  test('the same card never fires the same power-up twice', () => {
    const answers = [scored(1, false, NEW), scored(1, true, NEW), scored(1, true, NEW)]
    const { state, payouts } = answered(answers, ['beginners_luck'])

    expect(state.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
    expect(folded(payouts)).toBe(1.1)
  })

  test('a power-up firing on several cards records a firing per card', () => {
    const answers = [1, 2, 3].map((id) => scored(id, true, NEW))
    const { state, payouts } = answered(answers, ['beginners_luck'])

    expect(state.firings.map(({ card_id }) => card_id)).toEqual([1, 2, 3])
    expect(folded(payouts)).toBe(1.3)
  })

  test('pays each firing in slot order', () => {
    const pass = scored(1, true, { ...NEW, ...LONG_HELD })

    const forward = answered([pass], ['steady_hand', 'beginners_luck']).payouts[0]
    const reverse = answered([pass], ['beginners_luck', 'steady_hand']).payouts[0]

    expect(forward).toEqual([
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'beginners_luck', fortune: 0.1, points: 0 }
    ])
    expect(reverse.map(({ key }) => key)).toEqual(['beginners_luck', 'steady_hand'])
  })

  test('records every answer in order, fails included', () => {
    const answers = [scored(1, false), scored(1), scored(2, false, NEW)]

    expect(answered(answers).state.history).toEqual(
      answers.map((next) => ({ kind: 'answer', answer: next }))
    )
  })

  test('leaves the state it was given untouched, so a discarded result previews', () => {
    const before = answered(run(5), ['hot_hand']).state
    const kept = structuredClone(before)
    const preview = answer(before, scored(9))

    expect(preview.firings).toEqual([{ key: 'hot_hand', fortune: 0.1, points: 0 }])
    expect(before).toEqual(kept)
  })

  test('Redemption pays a tenth for an overdue pass', () => {
    expect(answered([scored(1, true, { overdue: true })], ['redemption']).payouts).toEqual([
      [{ key: 'redemption', fortune: 0.1, points: 0 }]
    ])
  })

  test('Redemption pays nothing for a lapsed pass that is not overdue', () => {
    expect(answered([scored(1, true, { lapsed: true })], ['redemption']).payouts).toEqual([[]])
  })
})

describe('answer fortune folding', () => {
  test.each([
    [5, 1, []],
    [6, 1.1, [{ key: 'hot_hand', fortune: 0.1, points: 0 }]],
    [10, 1.5, [{ key: 'hot_hand', fortune: 0.1, points: 0 }]],
    [11, 1.7, [{ key: 'hot_hand', fortune: 0.2, points: 0 }]],
    [16, 2.8, [{ key: 'hot_hand', fortune: 0.3, points: 0 }]],
    [20, 4, [{ key: 'hot_hand', fortune: 0.3, points: 0 }]]
  ])('a %i-pass Hot Hand run folds to Fortune %d', (count, fortune, last) => {
    const { payouts } = answered(run(count), ['hot_hand'])

    expect(payouts.at(-1)).toEqual(last)
    expect(folded(payouts)).toBe(fortune)
  })

  test('a 20-pass Hot Hand run at 80% folds to Fortune 6.7', () => {
    expect(folded(answered(run(20, 0.8), ['hot_hand']).payouts)).toBe(6.7)
  })

  test('Steady Hand and Redemption on one answer each pay a tenth', () => {
    const pass = scored(1, true, { ...LONG_HELD, overdue: true })
    const { payouts } = answered([pass], ['steady_hand', 'redemption'])

    expect(payouts[0]).toEqual([
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.2)
  })

  test('Hot Hand, Steady Hand and Redemption on one answer fold to the tenth', () => {
    const pass = scored(11, true, { ...LONG_HELD, overdue: true, target_retention: 0.9 })
    const { payouts } = answered([...run(10), pass], ['hot_hand', 'steady_hand', 'redemption'])

    expect(payouts.at(-1)).toEqual([
      { key: 'hot_hand', fortune: 0.2, points: 0 },
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.9)
  })

  test('Hot Hand reads straight through a hand play in the history', () => {
    const ctx = { card_id: 6, pool: [7, 8] }
    const warm = answered(run(5), ['hot_hand']).state
    const traded = play(
      opened({ ...warm, charges: { draw_again: 1 } }, ctx),
      { kind: 'choose', option: 7 },
      ctx
    ).state

    expect(traded.history.at(-1).kind).toBe('hand-play')
    expect(answer(traded, scored(7)).firings).toEqual([
      { key: 'hot_hand', fortune: 0.1, points: 0 }
    ])
  })
})

describe('finish', () => {
  test('spends nothing when nothing fired', () => {
    expect(finish(answered(run(5), ['hot_hand']).state)).toEqual([])
  })

  test('spends each fired slotted power-up once, in the order it first fired', () => {
    const answers = [scored(1, true, LONG_HELD), scored(2, true, NEW), scored(3, true, LONG_HELD)]
    const { state } = answered(answers, ['beginners_luck', 'steady_hand'])

    expect(finish(state)).toEqual([
      { key: 'steady_hand', at: { kind: 'finish' } },
      { key: 'beginners_luck', at: { kind: 'finish' } }
    ])
  })

  test('leaves an equipped power-up that never fired unspent', () => {
    const { state } = answered([scored(1, true, NEW)], ['beginners_luck', 'redemption'])

    expect(finish(state)).toEqual([{ key: 'beginners_luck', at: { kind: 'finish' } }])
  })
})

describe('play', () => {
  test('asks for a roll of the Draw Again offer count, spending nothing', () => {
    const before = handState()
    const outcome = play(before, PLAY, ctxOf())

    expect(outcome).toEqual({
      state: before,
      roll: { key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS },
      spends: []
    })
    expect(outcome.state).toBe(before)
  })

  test.each([
    [[1, 2], [2]],
    [
      [1, 2, 3],
      [2, 3]
    ],
    [
      [1, 2, 3, 4],
      [2, 3, 4]
    ]
  ])('with queue %j offers the whole pool without a roll', (queue, options) => {
    const { state, roll } = play(handState(), PLAY, ctxOf(queue))

    expect(roll).toBeUndefined()
    expect(state.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options,
      open: true
    })
  })

  test('asks for a roll once the pool is one bigger than the offer count', () => {
    expect(play(handState(), PLAY, ctxOf([1, 2, 3, 4, 5])).roll).toEqual({
      key: 'draw_again',
      card_id: 1,
      count: DRAW_AGAIN_OFFERS
    })
  })

  test.each([
    ['on the last card', handState(), ctxOf([2])],
    ['with no active card', handState(), ctxOf([])],
    ['once every charge is played', handState({ played: ['draw_again'] }), ctxOf()],
    ['while an offer is already open', opened(handState()), ctxOf()]
  ])('is refused %s', (_, before, ctx) => {
    expect(play(before, PLAY, ctx)).toEqual({ state: before, spends: [] })
  })
})

describe('play rolled', () => {
  test('opens a choice of distinct later cards from the rolls', () => {
    expect(opened(handState()).pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3, 4],
      open: true
    })
  })

  test('draws each roll from the cards still left', () => {
    expect(dealt(handState(), ctxOf(), [0.99, 0.99, 0]).pending.options).toEqual([6, 5, 2])
  })

  test('spends nothing', () => {
    const ctx = ctxOf()
    const { state, spends } = play(handState(), rolled(ctx), ctx)

    expect(spends).toEqual([])
    expect(state.played).toEqual([])
  })

  test('is ignored once its card is no longer active', () => {
    const before = handState()
    const ctx = ctxOf([2, 3, 4, 5, 6])

    expect(play(before, rolled(ctxOf()), ctx).state).toBe(before)
  })
})

describe('play choose', () => {
  test('swaps in and serves the pick, records the play and pays a charge', () => {
    const before = opened(handState())
    const outcome = play(before, { kind: 'choose', option: 3 }, ctxOf())

    expect(outcome.swap).toEqual({ from: 1, to: 3 })
    expect(outcome.served).toBe(3)
    expect(outcome.spends).toEqual([
      { key: 'draw_again', at: { kind: 'play', play: 0, charge: 0 } }
    ])
    expect(outcome.state.played).toEqual(['draw_again'])
    expect(outcome.state.pending).toBeNull()
    expect(outcome.state.history).toEqual([
      { kind: 'hand-play', key: 'draw_again', card_id: 1, picked: 3 }
    ])
  })

  test('records the play after the answers before it', () => {
    const warm = answered([scored(9)]).state
    const { state } = play(
      opened({ ...warm, charges: { draw_again: 1 } }),
      {
        kind: 'choose',
        option: 3
      },
      ctxOf()
    )

    expect(state.history.map(({ kind }) => kind)).toEqual(['answer', 'hand-play'])
  })

  test('numbers a second play after the first', () => {
    const before = opened(handState({ charges: { draw_again: 2 }, played: ['draw_again'] }))
    const { spends } = play(before, { kind: 'choose', option: 3 }, ctxOf())

    expect(spends).toEqual([{ key: 'draw_again', at: { kind: 'play', play: 1, charge: 0 } }])
  })

  test('is refused for a card outside the offer', () => {
    const before = opened(handState())

    expect(play(before, { kind: 'choose', option: 6 }, ctxOf())).toEqual({
      state: before,
      spends: []
    })
  })

  test('is refused once an offered card has left the later pool', () => {
    const before = opened(handState())

    expect(play(before, { kind: 'choose', option: 2 }, ctxOf([1, 2, 3, 5, 6])).state).toBe(before)
  })

  test('is refused with no choice open', () => {
    const before = handState()

    expect(play(before, { kind: 'choose', option: 2 }, ctxOf()).state).toBe(before)
  })
})

describe('play dismiss', () => {
  test('closes the choice and spends nothing', () => {
    const { state, spends } = play(opened(handState()), { kind: 'dismiss' }, ctxOf())

    expect(state.pending.open).toBe(false)
    expect(state.played).toEqual([])
    expect(state.history).toEqual([])
    expect(spends).toEqual([])
  })

  test('a replay reopens the very same cards without a new roll', () => {
    const closed = dismissed(dealt(handState(), ctxOf(), [0.99, 0.5, 0]))
    const { state, roll } = play(closed, PLAY, ctxOf())

    expect(roll).toBeUndefined()
    expect(state.pending).toEqual({ ...closed.pending, open: true })
  })

  test('a replay rolls afresh once the active card has changed', () => {
    const closed = dismissed(opened(handState()))
    const ctx = ctxOf([2, 3, 4, 5, 6])
    const { state, roll } = play(closed, PLAY, ctx)

    expect(state).toBe(closed)
    expect(roll).toEqual({ key: 'draw_again', card_id: 2, count: DRAW_AGAIN_OFFERS })
  })

  test('a replay rolls afresh once an offered card has left the later pool', () => {
    const closed = dismissed(opened(handState()))

    expect(play(closed, PLAY, ctxOf([1, 2, 3, 5, 6])).roll).toEqual({
      key: 'draw_again',
      card_id: 1,
      count: DRAW_AGAIN_OFFERS
    })
  })

  test('changes nothing with no choice open', () => {
    const before = handState()

    expect(dismissed(before)).toBe(before)
  })
})

describe('pendingOf', () => {
  test('is the open choice while it still fits the context', () => {
    const open = opened(handState())

    expect(pendingOf(open, ctxOf())).toBe(open.pending)
  })

  test.each([
    ['a dismissed choice', dismissed(opened(handState())), ctxOf()],
    ['a choice for another card', opened(handState()), ctxOf([2, 3, 4, 5, 6])],
    ['a choice whose card left the pool', opened(handState()), ctxOf([1, 2, 3, 5, 6])],
    ['no choice', handState(), ctxOf()]
  ])('is null for %s', (_, state, ctx) => {
    expect(pendingOf(state, ctx)).toBeNull()
  })
})

describe('canPlay', () => {
  test('is true with an active card, a later card and a charge', () => {
    expect(canPlay(handState(), 'draw_again', ctxOf())).toBe(true)
  })

  test.each([
    ['the last card', handState(), ctxOf([1])],
    ['no charge left', handState({ played: ['draw_again'] }), ctxOf()],
    ['no charge owned', handState({ charges: {} }), ctxOf()],
    ['a choice already open', opened(handState()), ctxOf()]
  ])('is false on %s', (_, state, ctx) => {
    expect(canPlay(state, 'draw_again', ctx)).toBe(false)
  })
})

describe('chargesLeft', () => {
  test('counts the charges left after each play', () => {
    expect(chargesLeft(handState({ charges: { draw_again: 3 }, played: ['draw_again'] }))).toEqual({
      draw_again: 2
    })
  })

  test('is zero for a power-up never owned', () => {
    expect(chargesLeft(handState({ charges: {} }))).toEqual({ draw_again: 0 })
  })
})
