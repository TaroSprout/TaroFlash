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
import { POINTS_PER_PASS, scoreLadder } from '@shared/rewards'

const PLAIN = { risk: 0, hardness: 0, before_interval: 14, target_retention: 0.9 }
const LEARNING = { before_interval: 0 }
const MATURE = { before_interval: 30 }
const ROLLS = [0, 0, 0]

function scored(card_id, passed = true, facts = {}) {
  return { ...PLAIN, card_id, passed, ...facts }
}

function playOf(answer, history) {
  return { answer, history, points: POINTS_PER_PASS }
}

function answered(answers, equipped = []) {
  return answers.reduce(
    ({ state, payouts, history }, next) => {
      const outcome = answer(state, playOf(next, history))

      return {
        state: outcome.state,
        payouts: [...payouts, outcome.firings],
        history: [...history, next]
      }
    },
    { state: startPowerUps(equipped, {}), payouts: [], history: [] }
  )
}

function folded(payouts) {
  const deltas = payouts.flat().map(({ fortune }) => fortune)

  return deltas.reduce(addFortune, scoreLadder.base_fortune)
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

const DRAWN = { key: 'draw_again', card_id: 1, picked: 2 }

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
      pending: null
    })
  })
})

describe('answer', () => {
  test('an empty loadout fires nothing', () => {
    const { state, payouts } = answered([scored(1, true, LEARNING)])

    expect(payouts).toEqual([[]])
    expect(state.firings).toEqual([])
  })

  test('a slotted power-up whose condition a pass meets pays its tenth', () => {
    const { state, payouts } = answered([scored(1, true, LEARNING)], ['beginners_luck'])

    expect(payouts).toEqual([[{ key: 'beginners_luck', fortune: 0.1, points: 0 }]])
    expect(state.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('a pass that misses the condition fires nothing', () => {
    expect(answered([scored(1)], ['beginners_luck']).state.firings).toEqual([])
  })

  test('a failed mature card fires nothing', () => {
    expect(answered([scored(1, false, MATURE)], ['steady_hand']).state.firings).toEqual([])
  })

  test('the same card never fires the same power-up twice', () => {
    const answers = [
      scored(1, false, LEARNING),
      scored(1, true, LEARNING),
      scored(1, true, LEARNING)
    ]
    const { state, payouts } = answered(answers, ['beginners_luck'])

    expect(state.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
    expect(folded(payouts)).toBe(1.1)
  })

  test('a power-up firing on several cards records a firing per card', () => {
    const answers = [1, 2, 3].map((id) => scored(id, true, LEARNING))
    const { state, payouts } = answered(answers, ['beginners_luck'])

    expect(state.firings.map(({ card_id }) => card_id)).toEqual([1, 2, 3])
    expect(folded(payouts)).toBe(1.3)
  })

  test('pays each firing in slot order', () => {
    const pass = scored(1, true, { ...LEARNING, overdue: true })

    const forward = answered([pass], ['redemption', 'beginners_luck']).payouts[0]
    const reverse = answered([pass], ['beginners_luck', 'redemption']).payouts[0]

    expect(forward).toEqual([
      { key: 'redemption', fortune: 0.1, points: 0 },
      { key: 'beginners_luck', fortune: 0.1, points: 0 }
    ])
    expect(reverse.map(({ key }) => key)).toEqual(['beginners_luck', 'redemption'])
  })

  test('reads the history it is given, not one of its own', () => {
    const cold = startPowerUps(['hot_hand'], {})

    expect(answer(cold, playOf(scored(9), run(5))).firings).toEqual([
      { key: 'hot_hand', fortune: 0.1, points: 0 }
    ])
    expect(answer(cold, playOf(scored(9), [])).firings).toEqual([])
  })

  test('leaves the state it was given untouched, so a discarded result previews', () => {
    const before = answered(run(5), ['hot_hand']).state
    const kept = structuredClone(before)
    const preview = answer(before, playOf(scored(9), run(5)))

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
    const pass = scored(1, true, { ...MATURE, overdue: true })
    const { payouts } = answered([pass], ['steady_hand', 'redemption'])

    expect(payouts[0]).toEqual([
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.2)
  })

  test('Hot Hand, Steady Hand and Redemption on one answer fold to the tenth', () => {
    const pass = scored(11, true, { ...MATURE, overdue: true, target_retention: 0.9 })
    const { payouts } = answered([...run(10), pass], ['hot_hand', 'steady_hand', 'redemption'])

    expect(payouts.at(-1)).toEqual([
      { key: 'hot_hand', fortune: 0.2, points: 0 },
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.9)
  })

  test('Hot Hand still fires after a hand play', () => {
    const ctx = { card_id: 6, pool: [7, 8] }
    const warm = answered(run(5), ['hot_hand']).state
    const traded = play(
      opened({ ...warm, charges: { draw_again: 1 } }, ctx),
      { kind: 'choose', option: 7 },
      ctx
    ).state

    expect(traded.played).toEqual([{ key: 'draw_again', card_id: 6, picked: 7 }])
    expect(answer(traded, playOf(scored(7), run(5))).firings).toEqual([
      { key: 'hot_hand', fortune: 0.1, points: 0 }
    ])
  })
})

describe('finish', () => {
  test('spends nothing when nothing fired', () => {
    expect(finish(answered(run(5), ['hot_hand']).state)).toEqual([])
  })

  test('spends each fired slotted power-up once, in the order it first fired', () => {
    const answers = [scored(1, true, MATURE), scored(2, true, LEARNING), scored(3, true, MATURE)]
    const { state } = answered(answers, ['beginners_luck', 'steady_hand'])

    expect(finish(state)).toEqual([
      { key: 'steady_hand', at: { kind: 'finish' } },
      { key: 'beginners_luck', at: { kind: 'finish' } }
    ])
  })

  test('leaves an equipped power-up that never fired unspent', () => {
    const { state } = answered([scored(1, true, LEARNING)], ['beginners_luck', 'redemption'])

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
    ['once every charge is played', handState({ played: [DRAWN] }), ctxOf()],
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
    expect(outcome.state.played).toEqual([{ key: 'draw_again', card_id: 1, picked: 3 }])
    expect(outcome.state.pending).toBeNull()
  })

  test('numbers a second play after the first', () => {
    const before = opened(handState({ charges: { draw_again: 2 }, played: [DRAWN] }))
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
    ['no charge left', handState({ played: [DRAWN] }), ctxOf()],
    ['no charge owned', handState({ charges: {} }), ctxOf()],
    ['a choice already open', opened(handState()), ctxOf()]
  ])('is false on %s', (_, state, ctx) => {
    expect(canPlay(state, 'draw_again', ctx)).toBe(false)
  })
})

describe('chargesLeft', () => {
  test('counts the charges left after each play', () => {
    expect(chargesLeft(handState({ charges: { draw_again: 3 }, played: [DRAWN] }))).toEqual({
      draw_again: 2
    })
  })

  test('is zero for a power-up never owned', () => {
    expect(chargesLeft(handState({ charges: {} }))).toEqual({ draw_again: 0 })
  })
})
