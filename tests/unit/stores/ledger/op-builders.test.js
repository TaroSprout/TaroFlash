import { describe, test, expect } from 'vite-plus/test'
import { awardOp, buyOp, equipOp, grantOp, parseOp, spendOp } from '@/stores/ledger/op-builders'

const award = awardOp({ key: 'study.score_ladder', occasion: 'session:s1', amount: 5 })
const buy = buyOp({ key: 'redemption', occasion: 'u1', cost: 4 })
const spend = spendOp({ key: 'beginners_luck', occasion: 'session:s1:spend' })
const grant = grantOp({ key: 'grit', occasion: 'session:s1:loot:0' })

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

  test('a grant id is its kind, key and occasion', () => {
    expect(grant.id).toBe('grant:["grit","session:s1:loot:0"]')
  })

  test('each equip gets a fresh id', () => {
    const first = equipOp(['beginners_luck'])
    const second = equipOp(['beginners_luck'])

    expect(first.id).toMatch(/^equip:/)
    expect(first.id).not.toBe(second.id)
  })
})

describe('parseOp', () => {
  test.each([
    ['award', award],
    ['buy', buy],
    ['spend', spend],
    ['grant', grant],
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
    ['a grant with an unknown power-up', { ...grant, key: 'nope' }],
    ['a grant with no occasion', { ...grant, occasion: undefined }],
    ['an equip with no id', { kind: 'equip', keys: [] }],
    ['an equip with an unknown key', { kind: 'equip', id: 'equip:1', keys: ['nope'] }],
    ['an equip with a hand power-up', { kind: 'equip', id: 'equip:1', keys: ['draw_again'] }]
  ])('drops %s', (_, stored) => {
    expect(parseOp(stored)).toBeUndefined()
  })
})
