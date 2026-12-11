import { describe, test, expect } from 'vite-plus/test'
import { screenOf } from '@/views/study-session/machine/session-screen'
import {
  cashesOut,
  dealsIn,
  enterSfxOf,
  headerFades
} from '@/views/study-session/session-screen-move'

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })

const POSITIONS = {
  loading: study('loading'),
  cover: study('cover'),
  resuming: study('resuming'),
  hand: study('hand'),
  'hand + pouch': study('hand', { kind: 'pouch' }),
  studying: study('studying'),
  'studying + edit': study('studying', { kind: 'edit', card_id: 5 }),
  'studying + pouch': study('studying', { kind: 'pouch', card_id: 5 }),
  payout: { phase: 'summary' }
}

const ROUND_TITLE = 'study-session.round.title'
const HAND_TITLE = 'study-session.hand.title'

const EXPECTED = {
  loading: ['round', 'round', 'path', 'deal', ROUND_TITLE, 'ui.press', true],
  cover: ['round', 'round', 'path', 'deal', ROUND_TITLE, 'ui.press', true],
  resuming: ['resuming', 'studying', null, 'none', ROUND_TITLE, 'ui.press', true],
  hand: ['hand', 'round', 'hand', 'begin', HAND_TITLE, 'ui.press', true],
  'hand + pouch': ['hand', 'round', 'hand', 'begin', HAND_TITLE, 'ui.press', true],
  studying: ['studying', 'studying', null, 'none', null, 'ui.press', true],
  'studying + edit': ['studying-edit', 'studying', null, 'flip-done', null, 'ui.press', true],
  'studying + pouch': ['studying', 'studying', null, 'none', null, 'ui.press', true],
  payout: ['payout', 'payout', null, 'none', null, 'session.complete', false]
}

const HEADERS = {
  loading: ['close', 'swap-title', 'none', 'deal'],
  cover: ['close', 'swap-title', 'none', 'deal'],
  resuming: ['close', 'plain-title', 'none', null],
  hand: ['back', 'swap-title', 'pouch', 'deal'],
  'hand + pouch': ['back', 'swap-title', 'pouch', 'deal'],
  studying: ['stop', 'score', 'pouch', null],
  'studying + edit': ['stop', 'score', 'pouch', null],
  'studying + pouch': ['stop', 'score', 'pouch', null],
  payout: ['close', 'payout-score', 'none', null]
}

const NAMES = Object.keys(POSITIONS)

const screen = (name) => screenOf(POSITIONS[name])
const move = (from, to) => ({ from: from && screen(from), to: screen(to) })

describe('screenOf', () => {
  test('the tables cover every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
    expect(Object.keys(HEADERS)).toEqual(NAMES)
  })

  test.each(NAMES)('%s → screen fields', (name) => {
    const { name: screen_name, pane, scene, toolbar, title_key, enter_sfx } = screen(name)
    const { full_width } = screen(name)

    expect([screen_name, pane, scene, toolbar, title_key, enter_sfx, full_width]).toEqual(
      EXPECTED[name]
    )
  })

  test.each(NAMES)('%s → header', (name) => {
    const { nav, center, end, group } = screen(name).header

    expect([nav, center, end, group]).toEqual(HEADERS[name])
  })
})

describe('headerFades', () => {
  test.each([
    ['cover', 'hand', true],
    ['hand', 'cover', true],
    ['cover', 'studying', false],
    ['hand', 'studying', true],
    ['hand + pouch', 'studying', true],
    ['studying', 'payout', false],
    ['payout', 'loading', true],
    ['hand', 'hand + pouch', false],
    [null, 'cover', false]
  ])('%s → %s fades: %s', (from, to, fades) => {
    expect(headerFades(move(from, to))).toBe(fades)
  })
})

describe('cashesOut', () => {
  test.each([
    ['payout', 'loading', true],
    ['payout', 'cover', true],
    ['studying', 'payout', false],
    ['hand', 'cover', false],
    [null, 'cover', false]
  ])('%s → %s cashes out: %s', (from, to, cashes) => {
    expect(cashesOut(move(from, to))).toBe(cashes)
  })
})

describe('dealsIn', () => {
  test.each([
    ['hand', 'studying', true],
    ['hand + pouch', 'studying', true],
    ['resuming', 'studying', false],
    ['cover', 'studying', false],
    ['hand', 'studying + edit', false],
    ['studying', 'payout', false],
    [null, 'studying', false]
  ])('%s → %s deals in: %s', (from, to, deals) => {
    expect(dealsIn(move(from, to))).toBe(deals)
  })
})

describe('enterSfxOf', () => {
  test.each([
    ['cover', 'hand', 'ui.press'],
    ['cover', 'studying', 'ui.press'],
    ['studying', 'payout', 'session.complete'],
    [null, 'payout', 'session.complete']
  ])('%s → %s plays %s', (from, to, sfx) => {
    expect(enterSfxOf(move(from, to))).toBe(sfx)
  })
})
