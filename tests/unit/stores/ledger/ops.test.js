import { describe, test, expect } from 'vite-plus/test'
import {
  MAX_BATCH,
  apply,
  awardOp,
  buyOp,
  equipOp,
  fold,
  foldLoaded,
  nextRun,
  parseOp,
  spendOp
} from '@/stores/ledger/ops'

const base = { balance: 10, owned: { beginners_luck: 1 }, loadout: ['beginners_luck'] }

const award = awardOp({ key: 'study.score_ladder', occasion: 'session:s1', amount: 5 })
const buy = buyOp({ key: 'redemption', occasion: 'u1', cost: 4 })
const spend = spendOp({ key: 'beginners_luck', occasion: 'session:s1:spend' })

describe('op ids', () => {
  test('an award id is its kind, key and occasion', () => {
    expect(award.id).toBe('award:["study.score_ladder","session:s1"]')
  })

  test('a buy id is its occasion', () => {
    expect(buy.id).toBe('buy:u1')
  })

  test('a spend id is its kind, key and occasion', () => {
    expect(spend.id).toBe('spend:["beginners_luck","session:s1:spend"]')
  })

  test('each equip gets a fresh id', () => {
    const first = equipOp(['beginners_luck'])
    const second = equipOp(['beginners_luck'])

    expect(first.id).toMatch(/^equip:/)
    expect(first.id).not.toBe(second.id)
  })
})

describe('apply', () => {
  test('an award adds its amount to the balance', () => {
    expect(apply(base, award)).toEqual({ ...base, balance: 15 })
  })

  test('a buy takes its cost from the balance and adds one owned item', () => {
    expect(apply(base, buy)).toEqual({
      ...base,
      balance: 6,
      owned: { beginners_luck: 1, redemption: 1 }
    })
  })

  test('a spend takes one owned charge', () => {
    const two = { ...base, owned: { beginners_luck: 2 } }

    expect(apply(two, spend)).toEqual({ ...base, owned: { beginners_luck: 1 } })
  })

  test('a spend of the last charge removes the key from the loadout', () => {
    const equipped = { ...base, loadout: ['steady_hand', 'beginners_luck'] }

    expect(apply(equipped, spend)).toEqual({
      ...base,
      owned: { beginners_luck: 0 },
      loadout: ['steady_hand']
    })
  })

  test('a spend never takes the owned count below zero', () => {
    const spent = apply(base, spend)

    expect(apply(spent, spend).owned).toEqual({ beginners_luck: 0 })
  })

  test('a spend at zero charges leaves the loadout alone', () => {
    const empty = { ...base, owned: { beginners_luck: 0 } }

    expect(apply(empty, spend).loadout).toEqual(['beginners_luck'])
  })

  test('a spend of a key never owned leaves the loadout alone', () => {
    const unowned = { ...base, owned: {} }

    expect(apply(unowned, spend).loadout).toEqual(['beginners_luck'])
  })

  test('an equip replaces the loadout', () => {
    const equip = equipOp(['steady_hand', 'beginners_luck'])

    expect(apply(base, equip)).toEqual({ ...base, loadout: ['steady_hand', 'beginners_luck'] })
  })

  test('leaves the given state untouched', () => {
    apply(base, buy)

    expect(base).toEqual({ balance: 10, owned: { beginners_luck: 1 }, loadout: ['beginners_luck'] })
  })
})

describe('fold', () => {
  test('applies every op in order over the base', () => {
    const equip = equipOp([])

    expect(fold(base, [award, buy, spend, equip])).toEqual({
      balance: 11,
      owned: { beginners_luck: 0, redemption: 1 },
      loadout: []
    })
  })

  test('returns the base when no ops are pending', () => {
    expect(fold(base, [])).toBe(base)
  })
})

describe('foldLoaded', () => {
  test('folds the ops over every loaded field', () => {
    expect(foldLoaded(base, (state) => fold(state, [award, buy]))).toEqual({
      balance: 11,
      owned: { beginners_luck: 1, redemption: 1 },
      loadout: ['beginners_luck']
    })
  })

  test('folds each loaded field even when the others are still missing', () => {
    const partial = { balance: 10, owned: undefined, loadout: undefined }

    expect(foldLoaded(partial, (state) => fold(state, [award, buy, spend]))).toEqual({
      balance: 11,
      owned: undefined,
      loadout: undefined
    })
  })

  test('keeps the loadout while the owned read has no data', () => {
    const partial = { balance: 10, owned: undefined, loadout: ['beginners_luck'] }

    expect(foldLoaded(partial, (state) => fold(state, [spend]))).toEqual({
      balance: 10,
      owned: undefined,
      loadout: ['beginners_luck']
    })
  })

  test('leaves the balance missing while its read has no data', () => {
    const partial = {
      balance: undefined,
      owned: { beginners_luck: 1 },
      loadout: ['beginners_luck']
    }

    expect(foldLoaded(partial, (state) => fold(state, [award, buy]))).toEqual({
      balance: undefined,
      owned: { beginners_luck: 1, redemption: 1 },
      loadout: ['beginners_luck']
    })
  })
})

describe('nextRun', () => {
  test('takes the leading run of one kind', () => {
    const second = awardOp({ key: 'study.score_ladder', occasion: 'session:s2', amount: 1 })

    expect(nextRun([award, second, buy, award])).toEqual([award, second])
  })

  test('caps a run at the batch limit', () => {
    const awards = Array.from({ length: MAX_BATCH + 5 }, (_, index) =>
      awardOp({ key: 'study.score_ladder', occasion: `session:${index}`, amount: 1 })
    )

    expect(nextRun(awards)).toHaveLength(MAX_BATCH)
  })

  test('is empty with no ops', () => {
    expect(nextRun([])).toEqual([])
  })
})

describe('parseOp', () => {
  test.each([
    ['award', award],
    ['buy', buy],
    ['spend', spend],
    ['equip', equipOp(['beginners_luck'])],
    ['hand power-up spend', spendOp({ key: 'draw_again', occasion: 'session:s1:play:0:0' })]
  ])('round-trips a stored %s op', (_, op) => {
    const stored = JSON.parse(JSON.stringify(op))

    expect(parseOp(stored)).toEqual(op)
  })

  test('rebuilds the id of a keyed op from its payload', () => {
    expect(parseOp({ ...buy, id: 'forged' })).toEqual(buy)
  })

  test('drops fields an op does not carry', () => {
    expect(parseOp({ ...spend, extra: true })).toEqual(spend)
  })

  test.each([
    ['a non-object', 'award'],
    ['null', null],
    ['an unknown kind', { kind: 'gift', id: 'g1' }],
    ['an award with an unknown key', { ...award, key: 'nope' }],
    ['an award under the retired session score key', { ...award, key: 'study.session_score' }],
    ['an award with no amount', { ...award, amount: 0 }],
    ['an award with a fractional amount', { ...award, amount: 1.5 }],
    ['a buy with an unknown item', { ...buy, key: 'nope' }],
    ['a buy with a negative cost', { ...buy, cost: -1 }],
    ['a spend with an unknown power-up', { ...spend, key: 'nope' }],
    ['a spend with no occasion', { ...spend, occasion: undefined }],
    ['an equip with no id', { kind: 'equip', keys: [] }],
    ['an equip with an unknown key', { kind: 'equip', id: 'equip:1', keys: ['nope'] }],
    ['an equip with a hand power-up', { kind: 'equip', id: 'equip:1', keys: ['draw_again'] }]
  ])('drops %s', (_, stored) => {
    expect(parseOp(stored)).toBeUndefined()
  })
})
