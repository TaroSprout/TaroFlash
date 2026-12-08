import { describe, test, expect } from 'vite-plus/test'
import { positionOn } from '@/views/study-session/session-position'
import { step } from '@/views/study-session/session-machine'
import { INITIAL } from '@/views/study-session/session-state'
import { viewOf } from '@/views/study-session/session-view'
import { liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const SETTINGS = { kind: 'settings' }
const POUCH = { kind: 'pouch' }
const EDIT_1 = { kind: 'edit', card_id: 1 }
const BROWSING = { kind: 'browsing' }
const PAYOUT = { kind: 'payout' }
const STATS = { kind: 'stats' }

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })
const summary = (view) => ({ phase: 'summary', view })
const category = (name, mode = BROWSING) => summary({ kind: 'category', category: name, mode })

const FIRST_SEEN = { is_new: true, before_interval: 0, after_interval: 1 }

const entry = (card_id, overrides = {}) => studyEntry(card_id, { ...FIRST_SEEN, ...overrides })
const live = (phase, options = {}) => liveSession({ phase, ...options })

const LOADING = { status: 'loading', deck_ids: [1], attempt: 1, decks: [] }
const COVER = live('cover')
const STUDYING_1 = live('studying')
const STUDYING_2 = live('studying', { entries: [entry(1)] })
const SUMMARY = live('summary', { entries: [entry(1), entry(2, { is_new: false })] })

const CTX = { at: NOW, loadout: [] }

const EXIT = { kind: 'exit' }

function stateAt(session, position) {
  return studyState(session, { position })
}

function send(state, event) {
  return step(state, event, CTX)
}

function intend(state, intent) {
  return send(state, { type: 'intent', intent })
}

describe('positionOn', () => {
  test('entering the summary opens the payout and drops any study overlay', () => {
    expect(positionOn(study('studying', EDIT_1), { session: SUMMARY })).toEqual(summary(PAYOUT))
  })

  test.each([
    ['loading', study('loading')],
    ['cover settings', study('cover', SETTINGS)],
    ['studying settings', study('studying', SETTINGS)],
    ['bare studying', study('studying')]
  ])('the first summary arrival opens the payout from %s', (_name, at) => {
    expect(positionOn(at, { session: SUMMARY })).toEqual(summary(PAYOUT))
  })

  test('a change inside the summary keeps its view', () => {
    const at = summary(STATS)

    expect(positionOn(at, { session: SUMMARY })).toBe(at)
  })

  test('an emptied category falls back to the stats', () => {
    const emptied = live('summary', { queue: [2], entries: SUMMARY.record.entries })

    expect(positionOn(category('new'), { session: emptied })).toEqual(summary(STATS))
  })

  test('a category that still lists cards stays open', () => {
    const at = category('new')
    const trimmed = live('summary', { queue: [1], entries: SUMMARY.record.entries })

    expect(positionOn(at, { session: trimmed })).toBe(at)
  })

  test('a card that leaves the session drops out of the selection', () => {
    const at = category('correct', { kind: 'selecting', selected: [1, 2] })
    const trimmed = live('summary', { queue: [1], entries: SUMMARY.record.entries })

    expect(positionOn(at, { session: trimmed })).toEqual(
      category('correct', { kind: 'selecting', selected: [1] })
    )
  })

  test('a selection whose cards all stay is kept as is', () => {
    const at = category('correct', { kind: 'selecting', selected: [1, 2] })

    expect(positionOn(at, { session: SUMMARY })).toBe(at)
  })

  test('the editor stays open while its card is active', () => {
    expect(positionOn(study('studying', EDIT_1), { session: STUDYING_1 })).toEqual(
      study('studying', EDIT_1)
    )
  })

  test('the editor closes once its card stops being the active one', () => {
    expect(positionOn(study('studying', EDIT_1), { session: STUDYING_2 })).toEqual(
      study('studying')
    )
  })

  test('settings over the editor drops its resume edit when the active card changes', () => {
    const at = study('studying', { kind: 'settings', resume_edit: 1 })

    expect(positionOn(at, { session: STUDYING_2 })).toEqual(study('studying', SETTINGS))
  })

  test('settings over the editor keeps its resume edit while the card is active', () => {
    const at = study('studying', { kind: 'settings', resume_edit: 1 })

    expect(positionOn(at, { session: STUDYING_1 })).toEqual(at)
  })

  test('starting keeps settings open over the study stage', () => {
    expect(positionOn(study('cover', SETTINGS), { session: STUDYING_1 })).toEqual(
      study('studying', SETTINGS)
    )
  })

  test.each([
    ['loading', LOADING],
    ['cover', COVER]
  ])('%s keeps settings but drops a resume edit', (stage, session) => {
    const at = study('studying', { kind: 'settings', resume_edit: 1 })

    expect(positionOn(at, { session })).toEqual(study(stage, SETTINGS))
  })

  test.each([
    ['loading', LOADING],
    ['cover', COVER]
  ])('%s drops an edit overlay', (stage, session) => {
    expect(positionOn(study('studying', EDIT_1), { session })).toEqual(study(stage))
  })
})

describe('step / starting position', () => {
  test('an unopened session starts loading with no overlay', () => {
    expect(INITIAL.ui.position).toEqual(study('loading'))
    expect(studyState(LOADING).ui.position).toEqual(study('loading'))
  })

  test('the summary opens on the payout', () => {
    const { state } = intend(studyState(STUDYING_2), { kind: 'leave' })

    expect(state.session.record.phase).toBe('summary')
    expect(state.ui.position).toEqual(summary(PAYOUT))
  })

  test('a session change inside the summary keeps the open category', () => {
    const { state } = send(stateAt(SUMMARY, category('new')), { type: 'close-confirmed' })

    expect(state.session.record.closed).toBe(true)
    expect(state.ui.position).toEqual(category('new'))
  })
})

describe('step / resuming a stored session', () => {
  const CARDS = [1, 2].map((id) => ({ id, deck_id: 1, front_text: `front ${id}` }))
  const STORED = {
    version: 5,
    session_id: 'r',
    deck_ids: [1],
    queue: [1, 2],
    entries: [],
    sides: {}
  }

  function opened(stored) {
    return send(INITIAL, { type: 'opened', deck_ids: [1], stored }).state
  }

  test('opening without a stored snapshot waits on the loading stage', () => {
    expect(opened(undefined).ui.position).toEqual(study('loading'))
  })

  test('a stored snapshot holds the resuming stage until it lands on studying', () => {
    const draft = { session_id: 'fresh', cards: CARDS, sides: {} }
    const loaded = { type: 'bootstrap-loaded', attempt: 1, decks: [{ id: 1 }], draft, at: NOW }
    const fetching = send(opened({ ...STORED, closed: false, completed: false }), loaded)

    expect(fetching.state.ui.position).toEqual(study('resuming'))

    const restored = { type: 'restore-loaded', attempt: 1, cards: CARDS, at: NOW }

    expect(send(fetching.state, restored).state.ui.position).toEqual(study('studying'))
  })
})

describe('step / leave and exit', () => {
  test.each([
    ['loading', LOADING, study('loading')],
    ['cover', COVER, study('cover')],
    ['studying', STUDYING_1, study('studying')]
  ])('leave with nothing reviewed releases the session from %s', (_name, session, position) => {
    const { state, effects } = intend(stateAt(session, position), { kind: 'leave' })

    expect(state.session.status).toBe('released')
    expect(effects).toContainEqual(EXIT)
  })

  test.each([
    ['the bare study stage', STUDYING_1, study('studying')],
    ['the editor mid-study', STUDYING_1, study('studying', EDIT_1)],
    ['the summary payout', SUMMARY, summary(PAYOUT)]
  ])('back from %s leaves', (_name, session, position) => {
    const { state } = intend(stateAt(session, position), { kind: 'back' })

    expect(state.session.status).toBe('released')
  })

  test('dismiss from settings over the cover exits', () => {
    const { state, effects } = intend(stateAt(COVER, study('cover', SETTINGS)), {
      kind: 'dismiss'
    })

    expect(state.session.status).toBe('released')
    expect(effects).toContainEqual(EXIT)
  })

  test('a position step leaves the state with no effects', () => {
    const { state, effects } = intend(stateAt(COVER, study('cover', SETTINGS)), { kind: 'back' })

    expect(state.ui.position).toEqual(study('cover'))
    expect(effects).toEqual([])
  })

  test('a step that does not apply returns the same state', () => {
    const start = stateAt(COVER, study('cover'))

    expect(intend(start, { kind: 'show-stats' }).state).toBe(start)
  })
})

describe('step / the hand stage', () => {
  const HAND = study('hand')

  function dealt() {
    return intend(stateAt(COVER, study('cover')), { kind: 'deal' }).state
  }

  test('deal from the bare round screen opens the hand', () => {
    expect(dealt().ui.position).toEqual(HAND)
  })

  test.each([
    ['settings over the cover', COVER, study('cover', SETTINGS)],
    ['the loading stage', LOADING, study('loading')],
    ['the study stage', STUDYING_1, study('studying')]
  ])('deal from %s does nothing', (_name, session, position) => {
    const start = stateAt(session, position)

    expect(intend(start, { kind: 'deal' }).state).toBe(start)
  })

  test('a session change on the hand keeps the hand', () => {
    const { state } = send(dealt(), { type: 'cards-moved', card_ids: [2], deck_id: 9 })

    expect(state.session.record.queue).toEqual([1])
    expect(state.ui.position).toEqual(HAND)
  })

  test('start from the hand begins studying', () => {
    const { state } = intend(dealt(), { kind: 'start' })

    expect(state.session.record.phase).toBe('studying')
    expect(state.ui.position).toEqual(study('studying'))
  })

  test('start from the round screen does nothing', () => {
    const start = stateAt(COVER, study('cover'))
    const { state, effects } = intend(start, { kind: 'start' })

    expect(state).toBe(start)
    expect(effects).toEqual([])
  })

  test.each(['back', 'dismiss'])('%s from the hand returns to the round screen', (kind) => {
    const { state } = intend(dealt(), { kind })

    expect(state.session.status).toBe('live')
    expect(state.ui.position).toEqual(study('cover'))
  })

  test('settings cannot open over the hand', () => {
    const hand = dealt()

    expect(intend(hand, { kind: 'open-settings' }).state).toBe(hand)
  })

  test('toggle-pouch opens the pouch over the hand, and again closes it', () => {
    const opened = intend(dealt(), { kind: 'toggle-pouch' }).state

    expect(opened.ui.position).toEqual(study('hand', POUCH))
    expect(viewOf(opened).pouch_open).toBe(true)

    const closed = intend(opened, { kind: 'toggle-pouch' }).state

    expect(closed.ui.position).toEqual(HAND)
    expect(viewOf(closed).pouch_open).toBe(false)
  })

  test.each([
    ['the round screen', COVER, study('cover')],
    ['the study stage', STUDYING_1, study('studying')]
  ])('toggle-pouch from %s does nothing', (_name, session, position) => {
    const start = stateAt(session, position)

    expect(intend(start, { kind: 'toggle-pouch' }).state).toBe(start)
  })

  test.each(['back', 'dismiss'])('%s with the pouch open leaves the hand and the pouch', (kind) => {
    const pouched = intend(dealt(), { kind: 'toggle-pouch' }).state
    const { state } = intend(pouched, { kind })

    expect(state.ui.position).toEqual(study('cover'))
    expect(viewOf(state).pouch_open).toBe(false)
  })

  test('a session change keeps the pouch open', () => {
    const pouched = intend(dealt(), { kind: 'toggle-pouch' }).state
    const { state } = send(pouched, { type: 'cards-moved', card_ids: [2], deck_id: 9 })

    expect(state.ui.position).toEqual(study('hand', POUCH))
  })

  test('start with the pouch open begins studying and drops the pouch', () => {
    const pouched = intend(dealt(), { kind: 'toggle-pouch' }).state
    const { state } = intend(pouched, { kind: 'start' })

    expect(state.session.record.phase).toBe('studying')
    expect(state.ui.position).toEqual(study('studying'))
  })
})

describe('step / study overlays', () => {
  test('edit opens the editor on the active card', () => {
    const { state } = intend(stateAt(STUDYING_1, study('studying')), { kind: 'edit' })

    expect(state.ui.position).toEqual(study('studying', EDIT_1))
    expect(viewOf(state).editing).toBe(true)
  })

  test('edit does nothing with no active card', () => {
    const exhausted = live('studying', { entries: [entry(1), entry(2)] })
    const { state } = intend(stateAt(exhausted, study('studying')), { kind: 'edit' })

    expect(viewOf(state).editing).toBe(false)
  })

  test.each([
    ['loading', LOADING],
    ['cover', COVER]
  ])('edit does nothing on %s', (stage, session) => {
    const { state } = intend(stateAt(session, study(stage)), { kind: 'edit' })

    expect(viewOf(state).editing).toBe(false)
  })

  test('the editor closes once its card stops being the active one', () => {
    const editing = intend(stateAt(STUDYING_1, study('studying')), { kind: 'edit' }).state

    const { state } = send(editing, { type: 'cards-moved', card_ids: [1], deck_id: 9 })

    expect(state.session.record.queue).toEqual([2])
    expect(viewOf(state).editing).toBe(false)
  })

  test('settings opened over the editor returns to it on back', () => {
    const editing = intend(stateAt(STUDYING_1, study('studying')), { kind: 'edit' }).state
    const settings = intend(editing, { kind: 'open-settings' }).state

    expect(viewOf(settings).editing).toBe(false)
    expect(viewOf(intend(settings, { kind: 'back' }).state).editing).toBe(true)
  })

  test('dismiss from settings mid-study returns to studying', () => {
    const { state, effects } = intend(stateAt(STUDYING_1, study('studying', SETTINGS)), {
      kind: 'dismiss'
    })

    expect(state.ui.position).toEqual(study('studying'))
    expect(effects).toEqual([])
  })

  test('stop-edit closes the study editor', () => {
    const { state } = intend(stateAt(STUDYING_1, study('studying', EDIT_1)), { kind: 'stop-edit' })

    expect(viewOf(state).editing).toBe(false)
  })
})

describe('step / can_edit', () => {
  test('is true while studying with no overlay', () => {
    expect(viewOf(stateAt(STUDYING_1, study('studying'))).can_edit).toBe(true)
  })

  test.each([
    ['loading', LOADING, study('loading')],
    ['cover', COVER, study('cover')],
    ['summary', SUMMARY, summary(PAYOUT)],
    ['editing', STUDYING_1, study('studying', EDIT_1)],
    ['settings', STUDYING_1, study('studying', SETTINGS)]
  ])('is false on %s', (_name, session, position) => {
    expect(viewOf(stateAt(session, position)).can_edit).toBe(false)
  })
})

describe('step / summary transitions', () => {
  function walk(intents, position = summary(PAYOUT)) {
    return intents.reduce(
      (state, intent) => intend(state, intent).state,
      stateAt(SUMMARY, position)
    )
  }

  test('open-category only works from the stats', () => {
    const open = { kind: 'open-category', category: 'new' }

    expect(viewOf(walk([open])).open_category).toBeNull()
    expect(viewOf(walk([{ kind: 'show-stats' }, open])).open_category).toBe('new')
  })

  test('open-category refuses a category with no cards', () => {
    const state = walk([{ kind: 'open-category', category: 'stuck' }], summary(STATS))

    expect(state.ui.position).toEqual(summary(STATS))
  })

  test('toggle-selecting enters and leaves selecting on a category, with its sfx', () => {
    const entered = intend(stateAt(SUMMARY, category('new')), { kind: 'toggle-selecting' })
    const left = intend(entered.state, { kind: 'toggle-selecting' })

    expect(viewOf(entered.state).is_selecting).toBe(true)
    expect(entered.effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
    expect(viewOf(left.state).is_selecting).toBe(false)
    expect(left.effects).toEqual([{ kind: 'sfx', id: 'ui.deselect' }])
  })

  test('select-card from browsing starts selecting with that card picked', () => {
    const { state, effects } = intend(stateAt(SUMMARY, category('new')), {
      kind: 'select-card',
      card_id: 1
    })

    expect(viewOf(state).selected_ids).toEqual([1])
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-select-all picks every category card, then clears them', () => {
    const all = walk([{ kind: 'toggle-selecting' }, { kind: 'toggle-select-all' }], category('new'))
    const none = intend(all, { kind: 'toggle-select-all' })

    expect(viewOf(all).all_selected).toBe(true)
    expect(viewOf(none.state).selected_count).toBe(0)
    expect(none.effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('back from selecting goes straight to the stats', () => {
    const state = walk([{ kind: 'toggle-selecting' }, { kind: 'back' }], category('new'))

    expect(state.ui.position).toEqual(summary(STATS))
  })

  test('back walks a summary card editor → category → stats → payout', () => {
    const editing = walk([{ kind: 'summary-edit', card_id: 4 }], category('new'))
    const browsing = intend(editing, { kind: 'back' }).state
    const stats = intend(browsing, { kind: 'back' }).state
    const payout = intend(stats, { kind: 'back' }).state

    expect(browsing.ui.position).toEqual(category('new'))
    expect(stats.ui.position).toEqual(summary(STATS))
    expect(payout.ui.position).toEqual(summary(PAYOUT))
  })

  test('a summary card editor opens on the front of the card it edits', () => {
    const state = walk([{ kind: 'summary-edit', card_id: 1 }], category('new'))

    expect(viewOf(state).summary_editing_card?.id).toBe(1)
    expect(viewOf(state).summary_editor_side).toBe('front')
  })

  test('flip turns the summary editor over and back, with the flip sfx', () => {
    const opened = walk([{ kind: 'summary-edit', card_id: 1 }], category('new'))
    const flipped = intend(opened, { kind: 'flip' })
    const back = intend(flipped.state, { kind: 'flip' })

    expect(viewOf(flipped.state).summary_editor_side).toBe('back')
    expect(flipped.effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
    expect(viewOf(back.state).summary_editor_side).toBe('front')
    expect(back.effects).toEqual([{ kind: 'sfx', id: 'card.flip-back' }])
  })

  test('reopening the summary editor starts on the front again', () => {
    const state = walk(
      [
        { kind: 'summary-edit', card_id: 1 },
        { kind: 'flip' },
        { kind: 'stop-edit' },
        { kind: 'summary-edit', card_id: 1 }
      ],
      category('new')
    )

    expect(viewOf(state).summary_editor_side).toBe('front')
  })

  test('a summary card editor cannot open while selecting', () => {
    const state = walk(
      [{ kind: 'toggle-selecting' }, { kind: 'summary-edit', card_id: 4 }],
      category('new')
    )

    expect(viewOf(state).summary_editing_card).toBeUndefined()
    expect(viewOf(state).is_selecting).toBe(true)
  })

  test('stop-edit closes the summary card editor and keeps the category', () => {
    const state = walk(
      [{ kind: 'summary-edit', card_id: 4 }, { kind: 'stop-edit' }],
      category('new')
    )

    expect(viewOf(state).summary_editing_card).toBeUndefined()
    expect(viewOf(state).open_category).toBe('new')
  })

  test('close-category returns to the stats and resets the mode on the next open', () => {
    const state = walk(
      [
        { kind: 'toggle-selecting' },
        { kind: 'close-category' },
        { kind: 'open-category', category: 'new' }
      ],
      category('new')
    )

    expect(state.ui.position).toEqual(category('new'))
  })
})

describe('card write intents', () => {
  test('an edit-face over the study edit overlay saves the edited card, position unchanged', () => {
    const state = stateAt(STUDYING_1, study('studying', EDIT_1))

    const { state: next, effects } = intend(state, {
      kind: 'edit-face',
      side: 'front',
      text: 'Edited'
    })

    expect(next.ui.position).toEqual(state.ui.position)
    expect(next.session.saving).toBe(true)
    expect(effects).toEqual([
      { kind: 'save-card', card: STUDYING_1.cards.get(1), values: { front_text: 'Edited' } }
    ])
  })

  test('an edit-face in the summary editor saves the card being edited', () => {
    const editing = { kind: 'editing', card_id: 1, side: 'back' }
    const state = stateAt(SUMMARY, category('new', editing))

    const { effects } = intend(state, { kind: 'edit-face', side: 'back', text: 'World' })

    expect(effects).toEqual([
      { kind: 'save-card', card: SUMMARY.cards.get(1), values: { back_text: 'World' } }
    ])
  })

  test('an edit-face with no editor open saves nothing', () => {
    const state = stateAt(STUDYING_1, study('studying'))

    const { state: next, effects } = intend(state, { kind: 'edit-face', side: 'front', text: 'x' })

    expect(next).toBe(state)
    expect(effects).toEqual([])
  })

  test('a confirmed delete deletes the cards in one write', () => {
    const state = stateAt(SUMMARY, category('new'))

    const { effects } = send(state, { type: 'delete-confirmed', card_ids: [1, 2] })

    const cards = [SUMMARY.cards.get(1), SUMMARY.cards.get(2)]
    expect(effects).toEqual([{ kind: 'delete-cards', cards }])
  })

  test('a move drops each moved card, persisting once', () => {
    const state = stateAt(SUMMARY, category('new'))

    const { state: next, effects } = send(state, {
      type: 'cards-moved',
      card_ids: [1, 2],
      deck_id: 9
    })

    expect(next.session.record.queue).toEqual([])
    expect(effects.filter((effect) => effect.kind === 'persist')).toHaveLength(1)
  })
})
