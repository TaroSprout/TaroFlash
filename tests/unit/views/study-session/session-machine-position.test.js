import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { positionOn } from '@/views/study-session/machine/session-position'
import { IDLE } from '@/views/study-session/machine/session-handoff'
import { SCORE_START } from '@/views/study-session/machine/score-beat'
import { step } from '@/views/study-session/machine/session-machine'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { viewOf } from '@/views/study-session/machine/session-view'
import {
  bankingScore,
  liveSession,
  studyEntry,
  studyState,
  testRound
} from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const POUCH = { kind: 'pouch' }
const EDIT_1 = { kind: 'edit', card_id: 1 }

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })
const PAYOUT = { phase: 'summary' }

const FIRST_SEEN = { is_new: true, before_interval: 0, after_interval: 1 }

const entry = (card_id, overrides = {}) => studyEntry(card_id, { ...FIRST_SEEN, ...overrides })
const live = (phase, options = {}) => liveSession({ phase, ...options })

const LOADING = { status: 'loading', deck_ids: ['1'], attempt: 1, decks: [] }
const COVER = live('cover')
const STUDYING_1 = live('studying')
const STUDYING_2 = live('studying', { entries: [entry(1)], score: bankingScore() })
const SUMMARY = live('summary', {
  entries: [entry(1), entry(2, { is_new: false })],
  score: bankingScore()
})

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const EXIT = { kind: 'exit' }

function stateAt(session, position) {
  return studyState(session, { position })
}

function reachedBy(kind, session, stage) {
  return intend(stateAt(session, study(stage)), { kind }).state
}

function send(state, event) {
  return step(state, event, CTX)
}

function intend(state, intent) {
  return send(state, { type: 'intent', intent })
}

describe('positionOn', () => {
  const FREE = { handoff: IDLE, score: SCORE_START }

  test('entering the summary opens the payout and drops any study overlay', () => {
    expect(positionOn(study('studying', EDIT_1), { session: SUMMARY }, FREE)).toEqual(PAYOUT)
  })

  test.each([
    ['loading', study('loading')],
    ['bare studying', study('studying')]
  ])('the first summary arrival opens the payout from %s', (_name, at) => {
    expect(positionOn(at, { session: SUMMARY }, FREE)).toEqual(PAYOUT)
  })

  test('a change inside the summary keeps the payout', () => {
    const at = PAYOUT

    expect(positionOn(at, { session: SUMMARY }, FREE)).toBe(at)
  })

  test('the editor stays open while its card is active', () => {
    expect(positionOn(study('studying', EDIT_1), { session: STUDYING_1 }, FREE)).toEqual(
      study('studying', EDIT_1)
    )
  })

  test('the editor closes once its card stops being the active one', () => {
    expect(positionOn(study('studying', EDIT_1), { session: STUDYING_2 }, FREE)).toEqual(
      study('studying')
    )
  })

  test.each([
    ['loading', LOADING],
    ['cover', COVER]
  ])('%s drops an edit overlay', (stage, session) => {
    expect(positionOn(study('studying', EDIT_1), { session }, FREE)).toEqual(study(stage))
  })

  test.each(['counting', 'firing'])(
    'a summary reached while the score is %s holds the study stage',
    (bank) => {
      const at = study('studying')
      const hold = { handoff: IDLE, score: { ...SCORE_START, bank } }

      expect(positionOn(at, { session: SUMMARY }, hold)).toBe(at)
    }
  )

  test('a summary reached with the score still opens the payout', () => {
    expect(positionOn(study('studying'), { session: SUMMARY }, FREE)).toEqual(PAYOUT)
  })
})

describe('step / the last bank holds the payout', () => {
  function lastPassLanded() {
    const studying = studyState(
      live('studying', { queue: [1], decks: [{ id: 1, starting_side: 'front' }] })
    )
    const flipped = intend(studying, { kind: 'flip' }).state
    const graded = intend(flipped, { kind: 'grade', grade: Rating.Good }).state
    const settled = send(graded, { type: 'save-settled', card_id: 1, outcome: 'saved' }).state

    return send(settled, { type: 'fling-landed' }).state
  }

  test('the study stage holds after the landing until the score banks, then opens the payout', () => {
    const landed = lastPassLanded()
    const banked = send(landed, { type: 'score-banked' }).state

    expect(landed.session.record.phase).toBe('summary')
    expect(landed.ui.position).toEqual(study('studying'))
    expect(banked.ui.position).toEqual(PAYOUT)
  })

  test('dismissing mid-hold leaves the session', () => {
    const { state } = intend(lastPassLanded(), { kind: 'dismiss' })

    expect(state.session.status).toBe('released')
  })
})

describe('step / a failed last card with nothing to bank', () => {
  test('the payout opens as the card lands when its save settled mid-fling', () => {
    const studying = studyState(live('studying', { queue: [1] }))
    const flying = intend(studying, { kind: 'grade', grade: Rating.Again }).state
    const saved = send(flying, { type: 'save-settled', card_id: 1, outcome: 'saved' }).state
    const { state } = send(saved, { type: 'fling-landed' })

    expect(saved.session.record.phase).toBe('summary')
    expect(saved.ui.score.bank).toBe('still')
    expect(saved.ui.position).toEqual(study('studying'))
    expect(state.ui.position).toEqual(PAYOUT)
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
    expect(state.ui.position).toEqual(PAYOUT)
  })

  test('a leave that banks no clips still opens the payout', () => {
    const unbanked = live('studying', { entries: [entry(1)] })
    const { state, effects } = intend(studyState(unbanked), { kind: 'leave' })

    expect(state.ui.position).toEqual(PAYOUT)
    expect(effects).not.toContainEqual(EXIT)
  })

  test('a session change inside the summary keeps the payout', () => {
    const at_payout = stateAt(SUMMARY, PAYOUT)
    const session_id = at_payout.session.record.session_id
    const { state } = send(at_payout, { type: 'close-confirmed', session_id })

    expect(state.session.record.closed).toBe(true)
    expect(state.ui.position).toEqual(PAYOUT)
  })
})

describe('step / resuming a stored session', () => {
  const CARDS = ['1', '2'].map((id) => ({ id, deck_id: 1, front_text: `front ${id}` }))
  const STORED = {
    version: 11,
    round: testRound(),
    session_id: 'r',
    deck_ids: ['1'],
    queue: [1, 2],
    entries: [],
    sides: {}
  }

  function opened(stored) {
    return send(INITIAL, { type: 'opened', deck_ids: ['1'], stored }).state
  }

  test('opening without a stored snapshot waits on the loading stage', () => {
    expect(opened(undefined).ui.position).toEqual(study('loading'))
  })

  test('a stored snapshot holds the resuming stage until it lands on studying', () => {
    const draft = { session_id: 'fresh', cards: CARDS, sides: {}, tier: 0, moons: [] }
    const loaded = { type: 'bootstrap-loaded', attempt: 1, decks: [{ id: 1 }], draft, at: NOW }
    const fetching = send(opened({ ...STORED, closed: false, completed: false }), loaded)

    expect(fetching.state.ui.position).toEqual(study('resuming'))

    const restored = { type: 'restore-loaded', attempt: 1, cards: CARDS, at: NOW }

    expect(send(fetching.state, restored).state.ui.position).toEqual(study('studying'))
  })
})

describe('step / leave and cash out', () => {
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
    ['the summary payout', SUMMARY, PAYOUT]
  ])('back from %s leaves', (_name, session, position) => {
    const { state } = intend(stateAt(session, position), { kind: 'back' })

    expect(state.session.status).toBe('released')
  })

  test('cash out from the payout returns to the round page while the next round loads', () => {
    const { state, effects } = intend(stateAt(SUMMARY, PAYOUT), { kind: 'cash-out' })

    expect(state.session.status).toBe('loading')
    expect(state.ui.position).toEqual(study('loading'))
    expect(state.ui.came_from).toEqual(PAYOUT)
    expect(effects).toContainEqual({ kind: 'clear-snapshot' })
    expect(effects).not.toContainEqual(EXIT)
  })

  test('cash out outside the payout changes nothing', () => {
    const start = stateAt(STUDYING_1, study('studying'))

    expect(intend(start, { kind: 'cash-out' }).state).toBe(start)
  })

  test('a position step leaves the state with no effects', () => {
    const { state, effects } = intend(stateAt(STUDYING_1, study('studying', EDIT_1)), {
      kind: 'stop-edit'
    })

    expect(state.ui.position).toEqual(study('studying'))
    expect(effects).toEqual([])
  })

  test('a step that does not apply returns the same state', () => {
    const start = stateAt(COVER, study('cover'))

    expect(intend(start, { kind: 'stop-edit' }).state).toBe(start)
  })
})

describe('step / the hand stage', () => {
  const HAND = study('hand')

  function dealt() {
    return reachedBy('deal', COVER, 'cover')
  }

  test('deal from the bare round screen opens the hand', () => {
    expect(dealt().ui.position).toEqual(HAND)
  })

  test.each([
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

  test('toggle-pouch opens the pouch over the hand, and again closes it', () => {
    const opened = intend(dealt(), { kind: 'toggle-pouch' }).state

    expect(opened.ui.position).toEqual(study('hand', POUCH))
    expect(viewOf(opened).pouch_open).toBe(true)

    const closed = intend(opened, { kind: 'toggle-pouch' }).state

    expect(closed.ui.position).toEqual(HAND)
    expect(viewOf(closed).pouch_open).toBe(false)
  })

  test('toggle-pouch from the round screen does nothing', () => {
    const start = stateAt(COVER, study('cover'))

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

  test('stop-edit closes the study editor', () => {
    const { state } = intend(stateAt(STUDYING_1, study('studying', EDIT_1)), { kind: 'stop-edit' })

    expect(viewOf(state).editing).toBe(false)
  })
})

describe('step / the studying pouch', () => {
  const POUCH_1 = { kind: 'pouch', card_id: 1 }

  function pouched() {
    return reachedBy('toggle-pouch', STUDYING_1, 'studying')
  }

  test('toggle-pouch opens the pouch over the active card, and again closes it', () => {
    const opened = pouched()

    expect(opened.ui.position).toEqual(study('studying', POUCH_1))
    expect(viewOf(opened).pouch_open).toBe(true)

    const closed = intend(opened, { kind: 'toggle-pouch' }).state

    expect(closed.ui.position).toEqual(study('studying'))
    expect(viewOf(closed).pouch_open).toBe(false)
  })

  test('dismiss closes the pouch and keeps studying', () => {
    const { state, effects } = intend(pouched(), { kind: 'dismiss' })

    expect(state.ui.position).toEqual(study('studying'))
    expect(state.session.status).toBe('live')
    expect(effects).toEqual([])
  })

  test('the pouch closes once its card stops being the active one', () => {
    const { state } = send(pouched(), { type: 'cards-moved', card_ids: [1], deck_id: 9 })

    expect(state.session.record.queue).toEqual([2])
    expect(viewOf(state).pouch_open).toBe(false)
  })

  test('flipping leaves the pouch open', () => {
    const { state } = intend(pouched(), { kind: 'flip' })

    expect(state.ui.flip).toEqual({ card_id: 1, side: 'back' })
    expect(viewOf(state).pouch_open).toBe(true)
  })

  test('edit does nothing while the pouch is open', () => {
    const { state } = intend(pouched(), { kind: 'edit' })

    expect(state.ui.position).toEqual(study('studying', POUCH_1))
  })
})

describe('step / can_edit', () => {
  test('is true while studying with no overlay', () => {
    expect(viewOf(stateAt(STUDYING_1, study('studying'))).can_edit).toBe(true)
  })

  test.each([
    ['loading', LOADING, study('loading')],
    ['cover', COVER, study('cover')],
    ['summary', SUMMARY, PAYOUT],
    ['editing', STUDYING_1, study('studying', EDIT_1)]
  ])('is false on %s', (_name, session, position) => {
    expect(viewOf(stateAt(session, position)).can_edit).toBe(false)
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

  test('an edit-face with no editor open saves nothing', () => {
    const state = stateAt(STUDYING_1, study('studying'))

    const { state: next, effects } = intend(state, { kind: 'edit-face', side: 'front', text: 'x' })

    expect(next).toBe(state)
    expect(effects).toEqual([])
  })

  test('a confirmed delete deletes the cards in one write', () => {
    const state = stateAt(SUMMARY, PAYOUT)

    const { effects } = send(state, { type: 'delete-confirmed', card_ids: [1, 2] })

    const cards = [SUMMARY.cards.get(1), SUMMARY.cards.get(2)]
    expect(effects).toEqual([{ kind: 'delete-cards', cards }])
  })

  test('a move drops each moved card, persisting once', () => {
    const state = stateAt(SUMMARY, PAYOUT)

    const { state: next, effects } = send(state, {
      type: 'cards-moved',
      card_ids: [1, 2],
      deck_id: 9
    })

    expect(next.session.record.queue).toEqual([])
    expect(effects.filter((effect) => effect.kind === 'persist')).toHaveLength(1)
  })
})
