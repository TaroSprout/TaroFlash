import { describe, test, expect } from 'vite-plus/test'
import {
  backFrom,
  categoryFrom,
  categoryStepFrom,
  closeCategoryFrom,
  dismissFrom,
  editCardOf,
  editFrom,
  positionAfter,
  settingsFrom,
  statsFrom,
  stopEditFrom
} from '@/views/study-session/session-position'
import { pouchFrom } from '@/views/study-session/hand-position'
import { isBareStage, isStage } from '@/views/study-session/study-stage'
import {
  categoryModeOf,
  isPouchOpen,
  navModeFor,
  openCategoryOf,
  pageFor,
  toolbarVariantFor
} from '@/views/study-session/session-chrome'
import { emptySessionScore } from '@/views/study-session/session-powerups'

const SETTINGS = { kind: 'settings' }
const POUCH = { kind: 'pouch' }
const BROWSING = { kind: 'browsing' }
const SELECTING = { kind: 'selecting', selected: [] }

const NEW_RESULT = {
  card_id: 1,
  deck_id: 1,
  is_new: true,
  passed: true,
  lapses: 0,
  before_interval: 0,
  after_interval: 1
}
const SUMMARY_SESSION = {
  status: 'live',
  record: {
    session_id: 's1',
    deck_ids: [1],
    queue: [1],
    phase: 'summary',
    entries: [{ card_id: 1, result: NEW_RESULT, review: {}, prior: {}, save: 'saved' }],
    score: emptySessionScore(),
    sides: {}
  },
  cards: new Map([[1, { id: 1, deck_id: 1 }]]),
  decks: []
}

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })
const summary = (view) => ({ phase: 'summary', view })
const category = (mode, name = 'new') => summary({ kind: 'category', category: name, mode })

const POSITIONS = {
  loading: study('loading'),
  resuming: study('resuming'),
  'loading + settings': study('loading', SETTINGS),
  cover: study('cover'),
  'cover + settings': study('cover', SETTINGS),
  hand: study('hand'),
  'hand + pouch': study('hand', POUCH),
  studying: study('studying'),
  'studying + edit': study('studying', { kind: 'edit', card_id: 5 }),
  'studying + settings': study('studying', SETTINGS),
  'studying + settings over edit': study('studying', { kind: 'settings', resume_edit: 5 }),
  payout: summary({ kind: 'payout' }),
  stats: summary({ kind: 'stats' }),
  'category browsing': category(BROWSING),
  'category selecting': category(SELECTING),
  'category editing': category({ kind: 'editing', card_id: 7, side: 'front' })
}

const LEAVE = { leave: true }
const EXIT = { exit: true }
const CLOSE_OVERLAY = { overlay: null }
const TO_COVER = { hand: false }
const TO_PAYOUT = { view: { kind: 'payout' } }
const TO_STATS = { view: { kind: 'stats' } }
const toMode = (mode) => ({ view: { kind: 'category', category: 'new', mode } })
const TO_BROWSING = toMode(BROWSING)

const NAMES = Object.keys(POSITIONS)

describe('backFrom', () => {
  const EXPECTED = {
    loading: LEAVE,
    resuming: LEAVE,
    'loading + settings': CLOSE_OVERLAY,
    cover: LEAVE,
    'cover + settings': CLOSE_OVERLAY,
    hand: TO_COVER,
    'hand + pouch': TO_COVER,
    studying: LEAVE,
    'studying + edit': LEAVE,
    'studying + settings': CLOSE_OVERLAY,
    'studying + settings over edit': { overlay: { kind: 'edit', card_id: 5 } },
    payout: LEAVE,
    stats: TO_PAYOUT,
    'category browsing': TO_STATS,
    'category selecting': TO_STATS,
    'category editing': TO_BROWSING
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s', (name) => {
    expect(backFrom(POSITIONS[name])).toEqual(EXPECTED[name])
  })
})

describe('dismissFrom', () => {
  const EXPECTED = {
    loading: LEAVE,
    resuming: LEAVE,
    'loading + settings': EXIT,
    cover: LEAVE,
    'cover + settings': EXIT,
    hand: TO_COVER,
    'hand + pouch': TO_COVER,
    studying: LEAVE,
    'studying + edit': LEAVE,
    'studying + settings': CLOSE_OVERLAY,
    'studying + settings over edit': { overlay: { kind: 'edit', card_id: 5 } },
    payout: LEAVE,
    stats: TO_PAYOUT,
    'category browsing': TO_STATS,
    'category selecting': TO_STATS,
    'category editing': TO_BROWSING
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s', (name) => {
    expect(dismissFrom(POSITIONS[name])).toEqual(EXPECTED[name])
  })
})

describe('lookups', () => {
  const EXPECTED = {
    loading: ['round', 'close', 'deal'],
    resuming: ['studying', 'close', 'rating'],
    'loading + settings': ['settings', 'back', 'settings-reset'],
    cover: ['round', 'close', 'deal'],
    'cover + settings': ['settings', 'back', 'settings-reset'],
    hand: ['hand', 'back', 'begin'],
    'hand + pouch': ['hand', 'back', 'begin'],
    studying: ['studying', 'menu', 'rating'],
    'studying + edit': ['studying', 'menu', 'edit'],
    'studying + settings': ['settings', 'back', 'settings-reset'],
    'studying + settings over edit': ['settings', 'back', 'settings-reset'],
    payout: ['payout', 'close', 'rating'],
    stats: ['stats', 'back', 'summary-close'],
    'category browsing': ['summary-category', 'back', 'category-close'],
    'category selecting': ['summary-category', 'back', 'bulk'],
    'category editing': ['summary-category', 'back', 'summary-edit']
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s → page, nav mode, toolbar variant', (name) => {
    const position = POSITIONS[name]

    expect([pageFor(position), navModeFor(position), toolbarVariantFor(position)]).toEqual(
      EXPECTED[name]
    )
  })

  test.each(NAMES)('%s → open category, mode, editing card, bare studying', (name) => {
    const position = POSITIONS[name]
    const in_category = name.startsWith('category')

    expect(openCategoryOf(position)).toBe(in_category ? 'new' : null)
    expect(categoryModeOf(position)).toBe(in_category ? position.view.mode.kind : null)
    expect(editCardOf(position)).toBe(name === 'studying + edit' ? 5 : undefined)
    expect(isBareStage(position, 'studying')).toBe(name === 'studying')
    expect(isPouchOpen(position)).toBe(name === 'hand + pouch')
  })

  test('isStage matches the study stage whatever the overlay', () => {
    expect(isStage(POSITIONS['studying + edit'], 'studying')).toBe(true)
    expect(isBareStage(POSITIONS['studying + edit'], 'studying')).toBe(false)
  })

  test('openCategoryOf names the category that is open', () => {
    expect(openCategoryOf(category(BROWSING, 'stuck'))).toBe('stuck')
  })
})

describe('transitions', () => {
  function table(stepFrom, expected) {
    return NAMES.map((name) => [name, stepFrom, expected[name] ?? null])
  }

  const CASES = [
    ...table(settingsFrom, {
      loading: { overlay: SETTINGS },
      cover: { overlay: SETTINGS },
      studying: { overlay: SETTINGS },
      'studying + edit': { overlay: { kind: 'settings', resume_edit: 5 } }
    }).map((row) => ['settingsFrom', ...row]),
    ...table((position) => editFrom(position, 9), {
      studying: { overlay: { kind: 'edit', card_id: 9 } }
    }).map((row) => ['editFrom', ...row]),
    ...table(stopEditFrom, {
      'studying + edit': CLOSE_OVERLAY,
      'category editing': TO_BROWSING
    }).map((row) => ['stopEditFrom', ...row]),
    ...table(statsFrom, { payout: TO_STATS }).map((row) => ['statsFrom', ...row]),
    ...table((position) => categoryFrom(position, SUMMARY_SESSION, 'new'), {
      stats: { view: { kind: 'category', category: 'new', mode: BROWSING } }
    }).map((row) => ['categoryFrom', ...row]),
    ...table(closeCategoryFrom, {
      'category browsing': TO_STATS,
      'category selecting': TO_STATS,
      'category editing': TO_STATS
    }).map((row) => ['closeCategoryFrom', ...row]),
    ...table(pouchFrom, {
      hand: { pouch: true },
      'hand + pouch': { pouch: false }
    }).map((row) => ['pouchFrom', ...row])
  ]

  test.each(CASES)('%s from %s', (_label, name, stepFrom, expected) => {
    expect(stepFrom(POSITIONS[name])).toEqual(expected)
  })

  test('categoryFrom refuses a category with no cards', () => {
    expect(categoryFrom(POSITIONS.stats, SUMMARY_SESSION, 'stuck')).toBeNull()
  })

  test.each(['payout', 'stats'])('categoryStepFrom does nothing from %s', (name) => {
    const position = POSITIONS[name]

    expect(categoryStepFrom(position, SUMMARY_SESSION, { kind: 'toggle-selecting' })).toEqual({
      state: position,
      effects: []
    })
  })

  test('categoryStepFrom keeps the same position when the view does not change', () => {
    const position = POSITIONS['category browsing']
    const step = categoryStepFrom(position, SUMMARY_SESSION, { kind: 'toggle-select-all' })

    expect(step.state).toBe(position)
    expect(step.effects).toEqual([])
  })

  test('categoryStepFrom lifts a category step into the position', () => {
    const step = categoryStepFrom(POSITIONS['category browsing'], SUMMARY_SESSION, {
      kind: 'select-card',
      card_id: 1
    })

    expect(step).toEqual({
      state: category({ kind: 'selecting', selected: [1] }),
      effects: [{ kind: 'sfx', id: 'ui.select' }]
    })
  })

  test('editFrom does nothing with no active card', () => {
    expect(editFrom(POSITIONS.studying, undefined)).toBeNull()
  })
})

describe('positionAfter / the hand step', () => {
  const DEALT = { cover: study('hand') }
  const UNDEALT = { hand: study('cover'), 'hand + pouch': study('cover') }

  test.each(NAMES)('dealing from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { hand: true })).toEqual(DEALT[name] ?? position)
  })

  test.each(NAMES)('undealing from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { hand: false })).toEqual(UNDEALT[name] ?? position)
  })

  test('an overlay step leaves the hand as it is', () => {
    expect(positionAfter(study('hand'), { overlay: SETTINGS })).toEqual(study('hand'))
  })
})

describe('positionAfter / the pouch step', () => {
  const OPENED = { hand: study('hand', POUCH), 'hand + pouch': study('hand', POUCH) }
  const CLOSED = { hand: study('hand'), 'hand + pouch': study('hand') }

  test.each(NAMES)('opening the pouch from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { pouch: true })).toEqual(OPENED[name] ?? position)
  })

  test.each(NAMES)('closing the pouch from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { pouch: false })).toEqual(CLOSED[name] ?? position)
  })
})
