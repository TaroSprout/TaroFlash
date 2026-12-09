import { describe, test, expect } from 'vite-plus/test'
import { screenOf } from '@/views/study-session/session-screen'
import { enterSfxOf, headerFades, payoutEntry } from '@/views/study-session/session-screen-move'

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })
const summary = (view) => ({ phase: 'summary', view })
const category = (mode, name = 'new') => summary({ kind: 'category', category: name, mode })

const POSITIONS = {
  loading: study('loading'),
  cover: study('cover'),
  resuming: study('resuming'),
  hand: study('hand'),
  'hand + pouch': study('hand', { kind: 'pouch' }),
  studying: study('studying'),
  'studying + edit': study('studying', { kind: 'edit', card_id: 5 }),
  payout: summary({ kind: 'payout' }),
  stats: summary({ kind: 'stats' }),
  'category browsing': category({ kind: 'browsing' }),
  'category selecting': category({ kind: 'selecting', selected: [] }),
  'category editing': category({ kind: 'editing', card_id: 7, side: 'front' })
}

const ROUND_TITLE = 'study-session.round.title'
const CATEGORY_TITLE = 'session-summary.category.new-title'

const EXPECTED = {
  loading: ['round', 'round', 'main', 'path', 'deal', ROUND_TITLE, 'ui.press', true, 'shown'],
  cover: ['round', 'round', 'main', 'path', 'deal', ROUND_TITLE, 'ui.press', true, 'shown'],
  resuming: ['resuming', 'studying', 'main', null, 'none', ROUND_TITLE, 'ui.press', false, 'shown'],
  hand: [
    'hand',
    'round',
    'main',
    'hand',
    'begin',
    'study-session.hand.title',
    'ui.press',
    true,
    'shown'
  ],
  'hand + pouch': [
    'hand',
    'round',
    'main',
    'hand',
    'begin',
    'study-session.hand.title',
    'ui.press',
    true,
    'shown'
  ],
  studying: ['studying', 'studying', 'main', null, 'none', null, 'ui.press', false, 'shown'],
  'studying + edit': [
    'studying-edit',
    'studying',
    'main',
    null,
    'flip-done',
    null,
    'ui.press',
    false,
    'shown'
  ],
  payout: ['payout', 'payout', 'payout', null, 'none', null, 'session.complete', false, 'hidden'],
  stats: [
    'stats',
    'stats',
    'main',
    null,
    'close',
    'session-summary.stats-title',
    'ui.press',
    false,
    'shown'
  ],
  'category browsing': [
    'category',
    'summary-category',
    'main',
    null,
    'close',
    CATEGORY_TITLE,
    'dialog.open',
    false,
    'shown'
  ],
  'category selecting': [
    'category-selecting',
    'summary-category',
    'main',
    null,
    'bulk',
    CATEGORY_TITLE,
    'dialog.open',
    false,
    'shown'
  ],
  'category editing': [
    'category-editing',
    'summary-category',
    'main',
    null,
    'flip-done',
    CATEGORY_TITLE,
    'dialog.open',
    false,
    'shown'
  ]
}

const HEADERS = {
  loading: ['close', 'swap-title', 'none', 'reserved', 'deal'],
  cover: ['close', 'swap-title', 'none', 'reserved', 'deal'],
  resuming: ['close', 'plain-title', 'card-menu', 'shown', null],
  hand: ['back', 'swap-title', 'pouch', 'reserved', 'deal'],
  'hand + pouch': ['back', 'swap-title', 'pouch', 'reserved', 'deal'],
  studying: ['menu', 'score', 'none', 'absent', null],
  'studying + edit': ['menu', 'score', 'none', 'absent', null],
  payout: ['close', 'plain-title', 'none', 'reserved', null],
  stats: ['back', 'plain-title', 'none', 'reserved', null],
  'category browsing': ['back', 'plain-title', 'select', 'reserved', null],
  'category selecting': ['back', 'plain-title', 'select', 'reserved', null],
  'category editing': ['back', 'plain-title', 'none', 'reserved', null]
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
    const { name: screen_name, pane, layer, scene, toolbar, title_key, enter_sfx } = screen(name)
    const { full_width, chrome } = screen(name)

    expect([
      screen_name,
      pane,
      layer,
      scene,
      toolbar,
      title_key,
      enter_sfx,
      full_width,
      chrome
    ]).toEqual(EXPECTED[name])
  })

  test.each(NAMES)('%s → header', (name) => {
    const { nav, center, end, progress, group } = screen(name).header

    expect([nav, center, end, progress, group]).toEqual(HEADERS[name])
  })

  test('resolves the category title key from the open category', () => {
    expect(screenOf(category({ kind: 'browsing' }, 'stuck')).title_key).toBe(
      'session-summary.category.stuck-title'
    )
  })
})

describe('headerFades', () => {
  test.each([
    ['cover', 'hand', true],
    ['hand', 'cover', true],
    ['cover', 'studying', false],
    ['hand', 'studying', false],
    ['stats', 'category browsing', false],
    ['hand', 'hand + pouch', false],
    [null, 'cover', false]
  ])('%s → %s fades: %s', (from, to, fades) => {
    expect(headerFades(move(from, to))).toBe(fades)
  })
})

describe('payoutEntry', () => {
  test.each([
    ['studying', 'payout', 'animated'],
    [null, 'payout', 'animated'],
    ['stats', 'payout', 'instant'],
    ['payout', 'stats', 'instant'],
    [null, 'studying', 'animated'],
    ['cover', 'studying', 'animated'],
    ['category browsing', 'stats', 'animated']
  ])('%s → %s is %s', (from, to, entry) => {
    expect(payoutEntry(move(from, to))).toBe(entry)
  })
})

describe('enterSfxOf', () => {
  test.each([
    ['cover', 'hand', 'ui.press'],
    ['cover', 'studying', 'ui.press'],
    ['studying', 'payout', 'session.complete'],
    ['payout', 'stats', 'ui.press'],
    ['stats', 'payout', 'ui.press'],
    ['stats', 'category browsing', 'dialog.open'],
    ['category browsing', 'stats', 'ui.press']
  ])('%s → %s plays %s', (from, to, sfx) => {
    expect(enterSfxOf(move(from, to))).toBe(sfx)
  })
})
