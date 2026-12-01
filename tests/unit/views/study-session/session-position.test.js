import { describe, test, expect } from 'vite-plus/test'
import {
  backFrom,
  categoryFrom,
  categoryStepFrom,
  closeCategoryFrom,
  dismissFrom,
  editCardOf,
  editFrom,
  isBareStudying,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditFrom
} from '@/views/study-session/session-position'
import {
  categoryModeOf,
  navModeFor,
  openCategoryOf,
  pageFor,
  toolbarVariantFor
} from '@/views/study-session/session-chrome'

const SETTINGS = { kind: 'settings' }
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
    answers: [],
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
  'loading + settings': study('loading', SETTINGS),
  cover: study('cover'),
  'cover + settings': study('cover', SETTINGS),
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
const TO_PAYOUT = { view: { kind: 'payout' } }
const TO_STATS = { view: { kind: 'stats' } }
const toMode = (mode) => ({ view: { kind: 'category', category: 'new', mode } })
const TO_BROWSING = toMode(BROWSING)

const NAMES = Object.keys(POSITIONS)

describe('backFrom', () => {
  const EXPECTED = {
    loading: LEAVE,
    'loading + settings': CLOSE_OVERLAY,
    cover: LEAVE,
    'cover + settings': CLOSE_OVERLAY,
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
    'loading + settings': EXIT,
    cover: LEAVE,
    'cover + settings': EXIT,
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
    loading: ['studying', 'close', 'rating'],
    'loading + settings': ['settings', 'back', 'settings-reset'],
    cover: ['studying', 'close', 'rating'],
    'cover + settings': ['settings', 'back', 'settings-reset'],
    studying: ['studying', 'stop', 'rating'],
    'studying + edit': ['studying', 'stop', 'edit'],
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
    expect(isBareStudying(position)).toBe(name === 'studying')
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
    ...table((position) => summaryEditFrom(position, 3), {
      'category browsing': {
        view: {
          kind: 'category',
          category: 'new',
          mode: { kind: 'editing', card_id: 3, side: 'front' }
        }
      }
    }).map((row) => ['summaryEditFrom', ...row])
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
