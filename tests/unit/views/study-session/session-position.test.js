import { describe, test, expect } from 'vite-plus/test'
import {
  PAYOUT_VIEW,
  backFrom,
  browsingFrom,
  categoryFrom,
  categoryModeOf,
  closeCategoryFrom,
  composePosition,
  dismissFrom,
  editCardOf,
  editFrom,
  isBareStudying,
  navModeFor,
  openCategoryOf,
  pageFor,
  selectingFrom,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditCardOf,
  summaryEditFrom,
  toolbarVariantFor
} from '@/views/study-session/session-position'

const SETTINGS = { kind: 'settings' }
const BROWSING = { kind: 'browsing' }
const SELECTING = { kind: 'selecting' }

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
  'category editing': category({ kind: 'editing', card_id: 7 })
}

const LEAVE = { leave: true }
const EXIT = { exit: true }
const CLOSE_OVERLAY = { overlay: null }
const TO_PAYOUT = { view: { kind: 'payout' } }
const TO_STATS = { view: { kind: 'stats' } }
const TO_BROWSING = { view: { kind: 'category', category: 'new', mode: BROWSING } }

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

  test.each(NAMES)('%s → open category, mode, editing cards, bare studying', (name) => {
    const position = POSITIONS[name]
    const in_category = name.startsWith('category')

    expect(openCategoryOf(position)).toBe(in_category ? 'new' : null)
    expect(categoryModeOf(position)).toBe(in_category ? position.view.mode.kind : null)
    expect(summaryEditCardOf(position)).toBe(name === 'category editing' ? 7 : null)
    expect(editCardOf(position)).toBe(name === 'studying + edit' ? 5 : undefined)
    expect(isBareStudying(position)).toBe(name === 'studying')
  })

  test('openCategoryOf names the category that is open', () => {
    expect(openCategoryOf(category(BROWSING, 'stuck'))).toBe('stuck')
  })
})

describe('composePosition', () => {
  const EDIT_5 = { kind: 'edit', card_id: 5 }
  const STATS_VIEW = { kind: 'stats' }

  test('the summary carries its view and drops any study overlay', () => {
    expect(composePosition('summary', EDIT_5, STATS_VIEW, 5)).toEqual(summary(STATS_VIEW))
  })

  test('studying keeps an edit overlay on the active card', () => {
    expect(composePosition('studying', EDIT_5, PAYOUT_VIEW, 5)).toEqual(study('studying', EDIT_5))
  })

  test('studying drops an edit overlay whose card is no longer active', () => {
    expect(composePosition('studying', EDIT_5, PAYOUT_VIEW, 6)).toEqual(study('studying'))
  })

  test('studying drops an edit overlay when no card is active', () => {
    expect(composePosition('studying', EDIT_5, PAYOUT_VIEW, undefined)).toEqual(study('studying'))
  })

  test('studying keeps settings over an edit of the active card', () => {
    const overlay = { kind: 'settings', resume_edit: 5 }

    expect(composePosition('studying', overlay, PAYOUT_VIEW, 5)).toEqual(study('studying', overlay))
  })

  test('studying drops the resume edit of a card that is no longer active, keeping settings', () => {
    const overlay = { kind: 'settings', resume_edit: 5 }

    expect(composePosition('studying', overlay, PAYOUT_VIEW, 6)).toEqual(
      study('studying', SETTINGS)
    )
  })

  test('studying keeps plain settings and no overlay as they are', () => {
    expect(composePosition('studying', SETTINGS, PAYOUT_VIEW, 5)).toEqual(
      study('studying', SETTINGS)
    )
    expect(composePosition('studying', null, PAYOUT_VIEW, 5)).toEqual(study('studying'))
  })

  test.each(['loading', 'cover'])('%s keeps settings but drops its resume edit', (stage) => {
    const overlay = { kind: 'settings', resume_edit: 5 }

    expect(composePosition(stage, overlay, PAYOUT_VIEW, 5)).toEqual(study(stage, SETTINGS))
  })

  test.each(['loading', 'cover'])('%s drops an edit overlay', (stage) => {
    expect(composePosition(stage, EDIT_5, PAYOUT_VIEW, 5)).toEqual(study(stage))
  })

  test.each(['loading', 'cover'])('%s ignores the summary view', (stage) => {
    expect(composePosition(stage, null, STATS_VIEW, 5)).toEqual(study(stage))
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
    ...table((position) => categoryFrom(position, 'stuck'), {
      stats: { view: { kind: 'category', category: 'stuck', mode: BROWSING } }
    }).map((row) => ['categoryFrom', ...row]),
    ...table(closeCategoryFrom, {
      'category browsing': TO_STATS,
      'category selecting': TO_STATS,
      'category editing': TO_STATS
    }).map((row) => ['closeCategoryFrom', ...row]),
    ...table(selectingFrom, {
      'category browsing': { view: { kind: 'category', category: 'new', mode: SELECTING } }
    }).map((row) => ['selectingFrom', ...row]),
    ...table(browsingFrom, { 'category selecting': TO_BROWSING }).map((row) => [
      'browsingFrom',
      ...row
    ]),
    ...table((position) => summaryEditFrom(position, 3), {
      'category browsing': {
        view: { kind: 'category', category: 'new', mode: { kind: 'editing', card_id: 3 } }
      }
    }).map((row) => ['summaryEditFrom', ...row])
  ]

  test.each(CASES)('%s from %s', (_label, name, stepFrom, expected) => {
    expect(stepFrom(POSITIONS[name])).toEqual(expected)
  })

  test('editFrom does nothing with no active card', () => {
    expect(editFrom(POSITIONS.studying, undefined)).toBeNull()
  })
})
