import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { viewOf } from '@/views/study-session/session-view'
import { NO_ANNOUNCEMENTS, enqueueAwards } from '@/views/study-session/award-announcement'
import { liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, rewarding: true }

const CLOSE = { kind: 'award-close-call', ordinal: 1, recover: false }
const STREAK = { kind: 'award-hot-streak', recover: false }

const IDLE = { phase: 'idle' }
const SFX = { kind: 'sfx', id: 'nav.page-forward' }

const FORGOTTEN = {
  state: 'Review',
  stability: 1,
  difficulty: 5,
  due: '2025-01-02T00:00:00Z',
  last_review: '2025-01-01T00:00:00Z',
  reps: 3,
  lapses: 0,
  scheduled_days: 1,
  elapsed_days: 0,
  learning_steps: 0
}

function live(
  phase = 'studying',
  { queue = [1, 2, 3], served = [], entries, starting_side = 'front', sides = {}, forgotten } = {}
) {
  const decks = [{ id: 1, title: 'Deck', starting_side }]
  const recorded = entries ?? served.map((card_id) => studyEntry(card_id))
  const session = liveSession({ phase, queue, entries: recorded, sides, decks })

  if (forgotten === undefined) return session

  const cards = new Map(session.cards)
  cards.set(forgotten, { id: forgotten, deck_id: 1, review: FORGOTTEN })

  return { ...session, cards }
}

function stateAt(session, { handoff = IDLE, awards = [], position } = {}) {
  const announcements = enqueueAwards(NO_ANNOUNCEMENTS, awards)
  const ui = position ? { handoff, announcements, position } : { handoff, announcements }

  return studyState(session, ui)
}

function send(state, event) {
  return step(state, event, CTX)
}

function intend(state, intent) {
  return send(state, { type: 'intent', intent })
}

function land(state) {
  return send(state, { type: 'fling-landed' })
}

function flung(session = live(), grade = Rating.Good) {
  return intend(stateAt(session), { kind: 'grade', grade }).state
}

function entryIds(state) {
  return state.session.record.entries.map((entry) => entry.card_id)
}

const announcing = (incoming_id = 2) => ({ phase: 'announcing', incoming_id })
const flippingIn = (incoming_id = 2, side = 'front') => ({
  phase: 'flipping-in',
  incoming_id,
  side
})

const GRADED = live('studying', { served: [1] })

const SETTINGS_OPEN = { phase: 'study', stage: 'studying', overlay: { kind: 'settings' } }

describe('fling-landed', () => {
  test('flips the incoming card in once the graded card lands', () => {
    const flying = flung(live(), Rating.Hard)

    expect(entryIds(flying)).toEqual([1])
    expect(flying.session.record.entries[0].result.rating).toBe(Rating.Hard)

    const { state, effects } = land(flying)

    expect(state.session).toBe(flying.session)
    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toEqual([SFX])
  })

  test('the last card lands idle, its grade having served no card', () => {
    const flying = flung(live('studying', { queue: [1] }))

    expect(flying.session.record.phase).toBe('ending')
    expect(land(flying).state.ui.handoff).toEqual(IDLE)
  })

  test('lands idle once the session has started ending under it', () => {
    const left = intend(flung(), { kind: 'leave' }).state

    expect(left.session.record.phase).toBe('ending')
    expect(land(left).state.ui.handoff).toEqual(IDLE)
  })

  test('the departing card survives the incoming card being moved away mid-flight', () => {
    const flying = flung()
    const outgoing = flying.ui.handoff.outgoing

    const moved = send(flying, { type: 'cards-moved', card_ids: [2], deck_id: 9 }).state

    expect(moved.session.record.queue).toEqual([1, 3])
    expect(moved.ui.handoff).toMatchObject({ phase: 'flinging', outgoing })
    expect(viewOf(moved).departing).toEqual({ card: outgoing, side: 'front' })
    expect(land(moved).state.ui.handoff).toEqual(flippingIn(3))
  })

  test('is ignored outside a fling', () => {
    const at = stateAt(live())

    expect(land(at)).toEqual({ state: at, effects: [] })
  })
})

describe('a landed grade', () => {
  test('announces the awards it earned before the incoming card flips in', () => {
    const flying = flung(live('studying', { forgotten: 1 }))

    expect(viewOf(flying).announcement).toBeNull()

    const { state, effects } = land(flying)

    expect(state.ui.handoff).toEqual(announcing(2))
    expect(state.ui.announcements.queue).toMatchObject([{ key: 'close-call-1' }])
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
    expect(effects).not.toContainEqual(SFX)
  })

  test('flips the incoming card in on its starting side when nothing was earned', () => {
    const session = live('studying', { starting_side: 'back' })

    const { state, effects } = land(flung(session))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
    expect(effects).toContainEqual(SFX)
  })

  test('flips a random-deck card in on the side rolled for it', () => {
    const session = live('studying', { starting_side: 'random', sides: { 2: 'back' } })

    const { state } = land(flung(session))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
  })

  test('awards earned by the last card play while idle in the ending hold', () => {
    const last = live('studying', { queue: [1], forgotten: 1 })

    const { state } = land(flung(last))

    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toEqual(IDLE)
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
  })
})

describe('the session moving under a handoff', () => {
  test('a leave that unserves a re-served incoming card ends its flip', () => {
    const entries = [
      { ...studyEntry(1), save: 'failed' },
      { ...studyEntry(2), save: 'pending' }
    ]
    const failed = live('studying', { queue: [2, 1, 3], entries })

    const { state } = intend(stateAt(failed, { handoff: flippingIn(1) }), { kind: 'leave' })

    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('a failed save re-served behind the incoming card leaves its flip alone', () => {
    const pending = live('studying', { entries: [{ ...studyEntry(1), save: 'pending' }] })
    const at = stateAt(pending, { handoff: flippingIn(2) })

    const { state } = send(at, { type: 'save-settled', card_id: 1, outcome: 'failed', roll: 0.99 })

    expect(state.session.record.queue).toEqual([2, 3, 1])
    expect(state.ui.handoff).toEqual(flippingIn(2))
  })

  test.each([
    ['announcing', announcing(2)],
    ['flipping in', flippingIn(2)]
  ])('ends the handoff when the incoming card is moved away while %s', (_name, handoff) => {
    const at = stateAt(GRADED, { handoff, awards: [CLOSE] })

    const { state } = send(at, { type: 'cards-moved', card_ids: [2], deck_id: 9 })

    expect(state.session.record.queue).toEqual([1, 3])
    expect(state.ui.handoff).toEqual(IDLE)
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
  })

  test('entering the summary ends the handoff and clears the queue', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE, STREAK] })

    const { state } = intend(at, { kind: 'leave' })

    expect(state.session.record.phase).toBe('summary')
    expect(state.ui.handoff).toEqual(IDLE)
    expect(state.ui.announcements).toBe(NO_ANNOUNCEMENTS)
  })
})

describe('announcement-settled', () => {
  test('plays the next queued award before the flip', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE, STREAK] })

    const { state, effects } = send(at, { type: 'announcement-settled' })

    expect(state.ui.handoff).toEqual(announcing(2))
    expect(viewOf(state).announcement).toMatchObject({ key: 'hot-streak' })
    expect(effects).toEqual([])
  })

  test('flips the incoming card in once the last award settles', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    const { state, effects } = send(at, { type: 'announcement-settled' })

    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(state.ui.announcements).toBe(NO_ANNOUNCEMENTS)
    expect(effects).toEqual([SFX])
  })

  test('only pops the queue while idle', () => {
    const at = stateAt(live('ending'), { awards: [STREAK] })

    const { state, effects } = send(at, { type: 'announcement-settled' })

    expect(state.ui.handoff).toEqual(IDLE)
    expect(state.ui.announcements).toBe(NO_ANNOUNCEMENTS)
    expect(effects).toEqual([])
  })
})

describe('flip-in-done', () => {
  test('ends the handoff', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    expect(send(at, { type: 'flip-in-done' }).state.ui.handoff).toEqual(IDLE)
  })

  test('is ignored outside a flip-in', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    expect(send(at, { type: 'flip-in-done' }).state).toBe(at)
  })
})

describe('grade intent', () => {
  test('flings the active card while idle', () => {
    expect(intend(stateAt(live()), { kind: 'grade', grade: Rating.Easy }).effects).toContainEqual({
      kind: 'fling',
      grade: Rating.Easy
    })
  })

  test.each([
    ['mid-handoff', () => stateAt(live(), { handoff: flippingIn() })],
    ['mid-fling', () => flung()],
    ['on the cover', () => stateAt(live('cover'))],
    ['in the ending hold', () => stateAt(live('ending'))],
    ['over settings', () => stateAt(live(), { position: SETTINGS_OPEN })]
  ])('is refused %s', (_name, at) => {
    const state = at()

    expect(intend(state, { kind: 'grade', grade: Rating.Good })).toEqual({ state, effects: [] })
  })
})

describe('gating card actions while a handoff runs', () => {
  test.each([
    ['flinging', () => flung()],
    ['announcing', () => stateAt(live(), { handoff: announcing() })],
    ['flipping in', () => stateAt(live(), { handoff: flippingIn() })]
  ])('%s blocks edit, move, delete, and settings', (_name, stateOf) => {
    const at = stateOf()

    expect(viewOf(at).can_edit).toBe(false)
    expect(intend(at, { kind: 'edit' }).state).toBe(at)
    expect(intend(at, { kind: 'open-settings' }).state).toBe(at)
  })

  test.each([
    ['flinging', () => flung()],
    ['announcing', () => stateAt(GRADED, { handoff: announcing(), awards: [CLOSE] })],
    ['flipping in', () => stateAt(GRADED, { handoff: flippingIn() })]
  ])('%s refuses a flip and a prompt on the active card', (_name, stateOf) => {
    const at = stateOf()

    expect(intend(at, { kind: 'flip' })).toEqual({ state: at, effects: [] })
    expect(intend(at, { kind: 'delete-cards', target: { kind: 'active' } }).effects).toEqual([])
    expect(intend(at, { kind: 'move-cards', target: { kind: 'active' } }).effects).toEqual([])
  })

  test('an idle stage flips and prompts on the active card', () => {
    const at = stateAt(live())

    expect(intend(at, { kind: 'flip' }).state.ui.flip).toEqual({ card_id: 1, side: 'back' })
    expect(intend(at, { kind: 'delete-cards', target: { kind: 'active' } }).effects).toEqual([
      { kind: 'confirm-delete', card_ids: [1] }
    ])
  })

  test('an idle stage allows them', () => {
    const at = stateAt(live())

    expect(viewOf(at).can_edit).toBe(true)
    expect(intend(at, { kind: 'open-settings' }).state.ui.position.overlay).toEqual({
      kind: 'settings'
    })
  })
})

describe('leaving mid-fling', () => {
  test.each(['leave', 'back', 'dismiss'])('%s only leaves, letting the card fly on', (kind) => {
    const flying = flung()
    const { state, effects } = intend(flying, { kind })

    expect(entryIds(state)).toEqual([1])
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toBe(flying.ui.handoff)
    expect(effects.filter((effect) => effect.kind === 'persist')).toHaveLength(1)
  })

  test('leaving mid-announcement grades nothing more', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    expect(entryIds(intend(at, { kind: 'leave' }).state)).toEqual([1])
  })
})

describe('leaving bare studying mid-announcement', () => {
  test('skips the remaining announcements', () => {
    const at = stateAt(live('ending'), { awards: [CLOSE, STREAK] })

    const { state } = intend(at, { kind: 'open-settings' })

    expect(state.ui.position.overlay).toEqual({ kind: 'settings' })
    expect(state.ui.announcements).toBe(NO_ANNOUNCEMENTS)
  })

  test('does not replay them on return', () => {
    const at = stateAt(live('ending'), { awards: [CLOSE] })
    const opened = intend(at, { kind: 'open-settings' }).state

    const { state } = intend(opened, { kind: 'back' })

    expect(state.ui.position.overlay).toBeNull()
    expect(viewOf(state).announcement).toBeNull()
  })
})

describe('preview view', () => {
  test('previews the next card face down while idle', () => {
    const view = viewOf(stateAt(live()))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('cover')
    expect(view.handing_off).toBe(false)
  })

  test('previews the incoming card under the departing one mid-fling', () => {
    const view = viewOf(flung())

    expect(view.preview_card?.id).toBe(2)
    expect(view.active_card?.id).toBe(2)
    expect(view.departing?.card.id).toBe(1)
    expect(view.handing_off).toBe(false)
  })

  test('previews the incoming card through the handoff, on its flip side', () => {
    const view = viewOf(stateAt(GRADED, { handoff: flippingIn(2, 'back') }))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('back')
    expect(view.handing_off).toBe(true)
  })

  test('has nothing to preview behind the last card', () => {
    expect(viewOf(stateAt(live('studying', { queue: [1] }))).preview_card).toBeUndefined()
  })
})
