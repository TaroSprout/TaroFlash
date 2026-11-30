import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { viewOf } from '@/views/study-session/presenter-view'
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

function entryIds(state) {
  return state.session.record.entries.map((entry) => entry.card_id)
}

const flinging = (card_id = 1, grade = Rating.Good) => ({ phase: 'flinging', card_id, grade })
const announcing = (incoming_id = 2) => ({ phase: 'announcing', incoming_id })
const flippingIn = (incoming_id = 2, side = 'front') => ({
  phase: 'flipping-in',
  incoming_id,
  side
})

const GRADED = live('studying', { served: [1] })

describe('fling-started', () => {
  test('an idle stage starts flinging the active card', () => {
    const { state } = send(stateAt(live()), {
      type: 'fling-started',
      card_id: 1,
      grade: Rating.Hard
    })

    expect(state.ui.handoff).toEqual(flinging(1, Rating.Hard))
  })

  test.each([
    ['a card that is not active', live(), IDLE, 2],
    ['the ending hold', live('ending'), IDLE, 1],
    ['a handoff already under way', live(), flippingIn(), 1]
  ])('is ignored for %s', (_name, session, handoff, card_id) => {
    const at = stateAt(session, { handoff })

    expect(send(at, { type: 'fling-started', card_id, grade: Rating.Good }).state).toBe(at)
  })
})

describe('fling-landed', () => {
  test('grades the flung card and flips the incoming card in, in the same step', () => {
    const { state, effects } = land(stateAt(live(), { handoff: flinging() }))

    expect(entryIds(state)).toEqual([1])
    expect(state.session.record.entries[0].result.rating).toBe(Rating.Good)
    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toContainEqual(SFX)
  })

  test('the last card goes idle once its grade serves no card', () => {
    const { state } = land(stateAt(live('studying', { queue: [1] }), { handoff: flinging() }))

    expect(entryIds(state)).toEqual([1])
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('drops the grade when the flung card is no longer active', () => {
    const dropped = live('studying', { queue: [2, 3] })

    const { state, effects } = land(stateAt(dropped, { handoff: flinging() }))

    expect(state.session).toBe(dropped)
    expect(state.ui.handoff).toEqual(IDLE)
    expect(effects).toEqual([])
  })

  test('is ignored outside a fling', () => {
    const at = stateAt(live())

    expect(land(at)).toEqual({ state: at, effects: [] })
  })
})

describe('a landed grade', () => {
  test('announces the awards it earned before the incoming card flips in', () => {
    const { state, effects } = land(
      stateAt(live('studying', { forgotten: 1 }), { handoff: flinging() })
    )

    expect(state.ui.handoff).toEqual(announcing(2))
    expect(state.ui.announcements.queue).toMatchObject([{ key: 'close-call-1' }])
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
    expect(effects).not.toContainEqual(SFX)
  })

  test('flips the incoming card in on its starting side when nothing was earned', () => {
    const session = live('studying', { starting_side: 'back' })

    const { state, effects } = land(stateAt(session, { handoff: flinging() }))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
    expect(effects).toContainEqual(SFX)
  })

  test('flips a random-deck card in on the side rolled for it', () => {
    const session = live('studying', { starting_side: 'random', sides: { 2: 'back' } })

    const { state } = land(stateAt(session, { handoff: flinging() }))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
  })

  test('awards earned by the last card play while idle in the ending hold', () => {
    const last = live('studying', { queue: [1], forgotten: 1 })

    const { state } = land(stateAt(last, { handoff: flinging() }))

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
    expect(intend(stateAt(live()), { kind: 'grade', grade: Rating.Easy }).effects).toEqual([
      { kind: 'fling', grade: Rating.Easy }
    ])
  })

  test.each([
    ['mid-handoff', live(), flippingIn()],
    ['mid-fling', live(), flinging()],
    ['on the cover', live('cover'), IDLE],
    ['in the ending hold', live('ending'), IDLE]
  ])('flings nothing %s', (_name, session, handoff) => {
    const at = stateAt(session, { handoff })

    expect(intend(at, { kind: 'grade', grade: Rating.Good })).toEqual({ state: at, effects: [] })
  })
})

describe('gating card actions while a handoff runs', () => {
  test.each([
    ['flinging', flinging()],
    ['announcing', announcing()],
    ['flipping in', flippingIn()]
  ])('%s blocks edit, move, delete, and settings', (_name, handoff) => {
    const at = stateAt(live(), { handoff })

    expect(viewOf(at).can_edit).toBe(false)
    expect(intend(at, { kind: 'edit' }).state).toBe(at)
    expect(intend(at, { kind: 'open-settings' }).state).toBe(at)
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
  test.each(['leave', 'back', 'dismiss'])('%s grades the flung card before leaving', (kind) => {
    const { state, effects } = intend(stateAt(live(), { handoff: flinging() }), { kind })

    expect(entryIds(state)).toEqual([1])
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toEqual(IDLE)
    expect(effects.filter((effect) => effect.kind === 'persist')).toHaveLength(1)
  })

  test('a fling whose card is gone leaves without a grade', () => {
    const at = stateAt(live('studying', { queue: [2, 3] }), { handoff: flinging() })

    const { state } = intend(at, { kind: 'leave' })

    expect(state.session.status).toBe('released')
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

  test('keeps previewing the next card mid-fling', () => {
    expect(viewOf(stateAt(live(), { handoff: flinging() })).preview_card?.id).toBe(2)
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
