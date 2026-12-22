import { describe, test, expect } from 'vite-plus/test'
import { startPowerUps } from '@shared/powerups'
import { parseRound } from '@/composables/study-session/round-parse'
import { DEALT_CARD, testRound } from '@tests/fixtures/study-session'

const VALID = testRound({
  score: { points: 12, fortune: 1.2 },
  answers: [
    { card_id: '1', passed: true },
    { card_id: '2', passed: false }
  ],
  powerups: startPowerUps(['beginners_luck'], { draw_again: 1 }),
  dealt: { 1: DEALT_CARD, 2: { ...DEALT_CARD, foil: true } },
  target: 30,
  tier: 2,
  boss: true,
  moons: ['eclipse', 'crescent', 'eclipse'],
  crossed_on: '1',
  ending: { played_out: true }
})

function stored(round) {
  return JSON.parse(JSON.stringify(round))
}

describe('parseRound', () => {
  test('accepts a valid round as written', () => {
    expect(parseRound(stored(VALID))).toEqual(VALID)
  })

  test.each([null, 'round', 7])('rejects %s', (value) => {
    expect(parseRound(value)).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['without points', { fortune: 1 }],
    ['with a non-finite fortune', { points: 1, fortune: null }]
  ])('rejects a score %s', (_, score) => {
    expect(parseRound({ ...stored(VALID), score })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['not a list', {}],
    ['with a fractional card id', [{ card_id: 1.5, passed: true }]],
    ['without a pass flag', [{ card_id: 1 }]]
  ])('rejects answers %s', (_, answers) => {
    expect(parseRound({ ...stored(VALID), answers })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['not a number', '30'],
    ['not finite', Infinity]
  ])('rejects a target %s', (_, target) => {
    expect(parseRound({ ...stored(VALID), target })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['not a number', '2'],
    ['fractional', 1.5],
    ['negative', -1]
  ])('rejects a tier %s', (_, tier) => {
    expect(parseRound({ ...stored(VALID), tier })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['not a boolean', 'true']
  ])('rejects a boss flag %s', (_, boss) => {
    expect(parseRound({ ...stored(VALID), boss })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['fractional', 1.5],
    ['empty text', '']
  ])('rejects a crossing card %s', (_, crossed_on) => {
    expect(parseRound({ ...stored(VALID), crossed_on })).toBeUndefined()
  })

  test('reads a round saved before it held an ending as not yet ended', () => {
    const { ending: _, ...legacy } = stored(VALID)

    expect(parseRound(legacy).ending).toBeNull()
  })

  test.each([
    ['not an object', 'played_out'],
    ['without a boolean', { played_out: 'yes' }]
  ])('rejects an ending %s', (_, ending) => {
    expect(parseRound({ ...stored(VALID), ending })).toBeUndefined()
  })

  test.each([
    ['missing', undefined],
    ['not a list', 'eclipse']
  ])('reads moons %s as none', (_, moons) => {
    expect(parseRound({ ...stored(VALID), moons }).moons).toEqual([])
  })

  test('drops a moon it does not know, keeping the rest', () => {
    const moons = ['eclipse', 'half_moon', 'eclipse']

    expect(parseRound({ ...stored(VALID), moons }).moons).toEqual(['eclipse', 'eclipse'])
  })

  test('accepts a round with no crossing card', () => {
    expect(parseRound({ ...stored(VALID), crossed_on: null }).crossed_on).toBeNull()
  })

  test.each([
    ['missing', undefined],
    ['a list', [DEALT_CARD]],
    ['not an object', 'dealt']
  ])('rejects dealt cards %s', (_, dealt) => {
    expect(parseRound({ ...stored(VALID), dealt })).toBeUndefined()
  })

  test('keeps only the card id and pass flag of an answer', () => {
    const answers = [{ card_id: 1, passed: true, points: 4 }]

    expect(parseRound({ ...stored(VALID), answers }).answers).toEqual([
      { card_id: '1', passed: true }
    ])
  })

  test.each([
    ['missing', undefined],
    ['without plays', { equipped: [], charges: {} }],
    ['not an object', 'powerups']
  ])('falls back to no power-ups when they are %s', (_, powerups) => {
    expect(parseRound({ ...stored(VALID), powerups }).powerups).toBeNull()
  })

  test('drops a single bad dealt card, keeping the rest', () => {
    const dealt = { ...stored(VALID).dealt, 3: { ...DEALT_CARD, risk: 'heavy' } }

    expect(parseRound({ ...stored(VALID), dealt }).dealt).toEqual(VALID.dealt)
  })

  test('drops a dealt card stored under the old weighting', () => {
    const old = { ...DEALT_CARD, recall: undefined, risk: undefined, hardness: undefined }
    const dealt = { ...stored(VALID).dealt, 3: { ...old, weight: 1, difficulty_factor: 1 } }

    expect(parseRound({ ...stored(VALID), dealt }).dealt).toEqual(VALID.dealt)
  })

  test('drops a dealt card whose hardness is outside 0 to 1', () => {
    const dealt = { ...stored(VALID).dealt, 3: { ...DEALT_CARD, hardness: 1.5 } }

    expect(parseRound({ ...stored(VALID), dealt }).dealt).toEqual(VALID.dealt)
  })

  test('drops a dealt card stored under a key that is not a card id', () => {
    const dealt = { ...stored(VALID).dealt, '': DEALT_CARD }

    expect(parseRound({ ...stored(VALID), dealt }).dealt).toEqual(VALID.dealt)
  })
})
